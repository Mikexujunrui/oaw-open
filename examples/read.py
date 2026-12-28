from pathlib import Path
import json
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sdk/python"))
from oaw import client


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python examples/read.py <https-origin>")
    else:
        info = client(sys.argv[1])("/api/compatibility")
        print(json.dumps({k: info.get(k) for k in ("version", "networkApi", "fileProtocol")}))
