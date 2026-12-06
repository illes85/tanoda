#!/usr/bin/env python3
"""Tanoda – Kokoro felolvasás külön folyamatként (mint a Piper): a szöveget a standard bemenetről olvassa, WAV-ot ír.
Használat: venv/bin/python kokoro_hang.py <hang, pl. af_heart> <kimenet.wav> [tempó] < szöveg.txt
Telepítés és modellfájlok: lásd a hangminta.py elejét. A szerver csak a Python standard könyvtárát használja, ez a kiegészítés a venv-ben él."""
import sys
from pathlib import Path

MAPPA = Path(__file__).resolve().parent / "hangmodellek" / "kokoro"


def main() -> None:
    hang, ki = sys.argv[1], sys.argv[2]
    tempo = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
    import kokoro_onnx
    import soundfile as sf
    k = kokoro_onnx.Kokoro(str(MAPPA / "kokoro-v1.0.int8.onnx"), str(MAPPA / "voices-v1.0.bin"))
    audio, sr = k.create(sys.stdin.read().strip(), voice=hang, speed=tempo, lang="en-gb" if hang.startswith("b") else "en-us")
    sf.write(ki, audio, sr)


if __name__ == "__main__":
    main()
