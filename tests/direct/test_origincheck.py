import json
import pytest

PROJECT = {"id": "demo", "name": "Fictional demo", "version": "v1",
           "chains": [{"id": 1, "name": "Ethereum"}],
           "sources": [{"id": "docs", "url": "https://docs.example.org/manifest"}]}
QUERY = {"schema": "aifold-origincheck/2", "projectId": "demo", "registryVersion": "v1",
         "targetChainId": 1, "tokenAddress": "0x" + "12" * 20,
         "targetUrl": "https://example.org/claim", "socialUrl": "", "observationId": "ab" * 16}
TEXT = "Fictional fixture: Ethereum token " + QUERY["tokenAddress"] + "; https://example.org/claim."


def setup_contract(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy("contracts/origincheck.py", str(direct_alice), sdk_version="v0.6.0-rc14")
    contract.register_project(json.dumps(PROJECT))
    direct_vm.sender = direct_alice
    return contract


def mock_sources(direct_vm, status="matched", text=TEXT):
    direct_vm.clear_mocks()
    direct_vm.mock_web(r"https://docs\.example\.org/manifest", {"status": 200, "body": text})
    claims = [] if status == "insufficient_evidence" else [{"sourceId": "docs", "kind": "supports", "quote": text}]
    # The pinned runner expects the model's TEXT, then parses JSON itself.
    direct_vm.mock_llm(r".*AIFOLD OriginCheck.*", json.dumps(json.dumps({"status": status, "claims": claims})))


def test_curator_only_and_immutable(direct_vm, direct_deploy, direct_alice, direct_bob):
    contract = setup_contract(direct_vm, direct_deploy, direct_alice)
    direct_vm.sender = direct_bob
    with direct_vm.expect_revert("Only owner"):
        contract.register_project(json.dumps(PROJECT))
    assert json.loads(contract.get_project("demo", "v1"))["sources"] == PROJECT["sources"]


def test_actual_sdk_stores_bound_result_and_rejects_replay(direct_vm, direct_deploy, direct_alice):
    contract = setup_contract(direct_vm, direct_deploy, direct_alice)
    mock_sources(direct_vm)
    request_id = contract.verify(json.dumps(QUERY))
    result = json.loads(contract.get_result(request_id))
    assert result["query"] == QUERY
    assert result["status"] == "matched"
    assert result["evidence"][0]["quote"] == TEXT
    assert direct_vm.run_validator() is True
    with direct_vm.expect_revert("Observation already exists"):
        contract.verify(json.dumps(QUERY))


def test_independent_validator_rejects_different_finding(direct_vm, direct_deploy, direct_alice):
    contract = setup_contract(direct_vm, direct_deploy, direct_alice)
    mock_sources(direct_vm)
    contract.verify(json.dumps(QUERY))
    mock_sources(direct_vm, status="insufficient_evidence")
    assert direct_vm.run_validator() is False


def test_independent_validator_rejects_changed_source(direct_vm, direct_deploy, direct_alice):
    contract = setup_contract(direct_vm, direct_deploy, direct_alice)
    mock_sources(direct_vm)
    contract.verify(json.dumps(QUERY))
    mock_sources(direct_vm, text="Changed official statement.")
    assert direct_vm.run_validator() is False


def test_insufficient_evidence_stays_inconclusive(direct_vm, direct_deploy, direct_alice):
    contract = setup_contract(direct_vm, direct_deploy, direct_alice)
    mock_sources(direct_vm, status="insufficient_evidence")
    result = json.loads(contract.get_result(contract.verify(json.dumps(QUERY))))
    assert result["status"] == "insufficient_evidence"
    assert result["evidence"] == []


def test_writer_and_network_checks(direct_vm, direct_deploy, direct_alice, direct_bob):
    contract = setup_contract(direct_vm, direct_deploy, direct_alice)
    direct_vm.sender = direct_bob
    with direct_vm.expect_revert("designated application writer"):
        contract.verify(json.dumps(QUERY))
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("Unregistered network"):
        contract.verify(json.dumps({**QUERY, "targetChainId": 8453}))
