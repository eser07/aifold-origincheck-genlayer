"""Preparation helper: reuse an authentic downloaded bundle; relocate only tool caches.
Normal venv users can run pytest -p gltest.direct.pytest_plugin tests/direct directly.
"""
import os
import shutil
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
packages = Path(sys.argv[1]).resolve()
bundle = Path(sys.argv[2]).resolve()
assert packages.is_relative_to(root) and bundle.is_relative_to(root)
sys.path.insert(0, str(packages))
os.environ["PYTEST_DISABLE_PLUGIN_AUTOLOAD"] = "1"
os.environ["GENVM_VERSION"] = "v0.6.0-rc14"
import gltest.direct.sdk_loader as loader

loader.CACHE_DIR = root / ".tools" / "direct-cache"
loader.BUNDLE_CACHE_DIR = loader.CACHE_DIR / "bundles-v2"
loader.TREE_CACHE_DIR = loader.CACHE_DIR / "trees-v2"
assert loader.TREE_CACHE_DIR.resolve().is_relative_to(root)
loader.BUNDLE_CACHE_DIR.mkdir(parents=True, exist_ok=True)
cached = loader.BUNDLE_CACHE_DIR / "genvm-universal-v0.6.0-rc14.tar.xz"
if not cached.exists():
    try:
        os.link(bundle, cached)
    except OSError:
        shutil.copyfile(bundle, cached)
import pytest
raise SystemExit(pytest.main(["-p", "gltest.direct.pytest_plugin", "tests/direct", "-q", "--tb=short"]))
