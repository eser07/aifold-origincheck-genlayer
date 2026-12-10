"""Host-side tests of the ACTUAL extracted policy functions. Not GenVM/direct-mode tests.

Only nondeterministic LLM calls and UserError are stubbed. Real runner loading is checked
separately by check-studio.mjs. These tests do not prove independent validator consensus.
"""
import ast
import hashlib
import json
import re
from pathlib import Path
from types import SimpleNamespace
import unittest


class UserError(Exception):
    pass


class PolicyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        source = Path(__file__).resolve().parents[1] / "contracts" / "origincheck.py"
        module = ast.parse(source.read_text(encoding="utf-8"))
        names = {"_error", "_canon", "_digest", "_url", "_clean_text", "_evaluate"}
        extracted = ast.Module(body=[n for n in module.body if isinstance(n, ast.FunctionDef) and n.name in names], type_ignores=[])
        cls.env = {"json": json, "re": re, "hashlib": hashlib,
                   "VERDICTS": ("matched", "conflicting", "retired", "insufficient_evidence"),
                   "gl": SimpleNamespace(vm=SimpleNamespace(UserError=UserError),
                                         nondet=SimpleNamespace(exec_prompt=lambda *_a, **_kw: {}))}
        exec(compile(extracted, str(source), "exec"), cls.env)

    def test_urls(self):
        fn = self.env["_url"]
        self.assertEqual(fn("https://example.org"), "https://example.org/")
        for url in ("https://127.0.0.1/", "https://localhost/", "https://x.internal/", "https://xn--x.org/",
                    "http://example.org/", "https://good.org@evil.org/", "https://example.org/?a=b",
                    "https://example.org/a/../b", "https://example.org/%2e"):
            with self.subTest(url=url), self.assertRaises(UserError):
                fn(url)

    def evaluate(self, answer):
        self.env["gl"].nondet.exec_prompt = lambda *_a, **_kw: answer
        docs = [{"sourceId": "docs", "url": "https://example.org/", "text": "Explicit source statement.",
                 "contentSha256": "a" * 64}]
        return self.env["_evaluate"]({}, docs)

    def test_grounded_positive_quote(self):
        answer = {"status": "matched", "claims": [{"sourceId": "docs", "kind": "supports", "quote": "Explicit source statement."}]}
        result = self.evaluate(answer)
        self.assertEqual(result["status"], "matched")
        self.assertEqual(result["evidence"][0]["quoteSha256"], hashlib.sha256(b"Explicit source statement.").hexdigest())

    def test_hallucinated_and_unknown_evidence(self):
        for claim in ({"sourceId": "docs", "kind": "supports", "quote": "Invented evidence"},
                      {"sourceId": "unknown", "kind": "supports", "quote": "Explicit source statement."}):
            with self.subTest(claim=claim), self.assertRaises(UserError):
                self.evaluate({"status": "matched", "claims": [claim]})

    def test_missing_evidence_is_not_match_or_fraud(self):
        with self.assertRaises(UserError):
            self.evaluate({"status": "matched", "claims": []})
        self.assertEqual(self.evaluate({"status": "insufficient_evidence", "claims": []})["status"], "insufficient_evidence")
        with self.assertRaises(UserError):
            self.evaluate({"status": "safe", "claims": []})

    def test_contradiction_and_retirement_need_corresponding_evidence(self):
        for status, kind in (("conflicting", "contradicts"), ("retired", "retired")):
            self.assertEqual(self.evaluate({"status": status, "claims": [{"sourceId": "docs", "kind": kind,
                "quote": "Explicit source statement."}]})["status"], status)
            with self.assertRaises(UserError):
                self.evaluate({"status": status, "claims": [{"sourceId": "docs", "kind": "supports",
                    "quote": "Explicit source statement."}]})

    def test_invalid_model_shape_and_repeated_source(self):
        for answer in ([], {"status": "matched", "claims": "text"}, {"status": "matched", "claims": [
                {"sourceId": "docs", "kind": "supports", "quote": "Explicit source statement."}] * 2}):
            with self.subTest(answer=answer), self.assertRaises(UserError):
                self.evaluate(answer)

    def test_canonical_protocol(self):
        obj = {"targetUrl": "https://example.org/", "schema": "aifold-origincheck/2", "targetChainId": 1}
        self.assertEqual(self.env["_canon"](obj), '{"schema":"aifold-origincheck/2","targetChainId":1,"targetUrl":"https://example.org/"}')


if __name__ == "__main__":
    unittest.main(verbosity=2)
