"""CRC (Cyclic Redundancy Check) over F_2[x] for real text/binary/hex payloads."""

from __future__ import annotations
from typing import Dict, List

from .gf2 import bits_to_str, poly_divmod_trace, poly_from_bits, poly_to_str

CRC_STANDARDS: Dict[str, dict] = {
    "CRC-4-ITU": {
        "name": "CRC-4-ITU",
        "width": 4,
        "generatorBits": "10011",  # x^4 + x + 1
        "description": "G.704 framing polynomial over GF(2).",
    },
    "CRC-8": {
        "name": "CRC-8-ATM",
        "width": 8,
        "generatorBits": "100000111",  # x^8 + x^2 + x + 1
        "description": "ATM HEC / standard 8-bit polynomial.",
    },
    "CRC-16-CCITT": {
        "name": "CRC-16-CCITT",
        "width": 16,
        "generatorBits": "10001000000100001",  # x^16 + x^12 + x^5 + 1
        "description": "X.25, Bluetooth, SD card, and XMODEM polynomial.",
    },
    "CRC-32": {
        "name": "CRC-32 (IEEE 802.3)",
        "width": 32,
        "generatorBits": "100000100110000010001110110110111",
        "description": "Ethernet, PNG, ZIP, and gzip generator polynomial.",
    },
}


def _payload_to_bits(payload: str, input_mode: str) -> str:
    mode = input_mode.lower()
    if mode == "binary":
        cleaned = payload.replace(" ", "").strip()
        if not cleaned or any(c not in "01" for c in cleaned):
            raise ValueError("Binary payload must contain only 0 and 1.")
        return cleaned
    if mode == "hex":
        cleaned = payload.replace(" ", "").replace("0x", "").strip()
        if not cleaned:
            raise ValueError("Hex payload cannot be empty.")
        try:
            raw = bytes.fromhex(cleaned)
        except ValueError as exc:
            raise ValueError("Invalid hexadecimal string.") from exc
        return "".join(f"{b:08b}" for b in raw)
    # Default: UTF-8 text
    if not payload:
        raise ValueError("Text payload cannot be empty.")
    return "".join(f"{b:08b}" for b in payload.encode("utf-8"))


def list_standards() -> List[dict]:
    items = []
    for key, cfg in CRC_STANDARDS.items():
        g = poly_from_bits(cfg["generatorBits"])
        items.append({
            "id": key,
            **cfg,
            "generatorHex": hex(int(cfg["generatorBits"], 2)).upper(),
            "generatorPoly": poly_to_str(g),
        })
    return items


def compute_crc(
    standard: str,
    payload: str,
    input_mode: str = "text",
    flip_positions: List[int] | None = None,
) -> dict:
    if standard not in CRC_STANDARDS:
        raise ValueError(f"Unknown CRC standard '{standard}'")
    cfg = CRC_STANDARDS[standard]
    width = cfg["width"]
    g = poly_from_bits(cfg["generatorBits"])

    data_bits_str = _payload_to_bits(payload, input_mode)
    if len(data_bits_str) > 256:
        raise ValueError("Payload too long for interactive trace (max 256 bits / 32 ASCII bytes).")
    data_bits = [int(c) for c in data_bits_str]

    # Append width zero bits: x^r * M(x)
    padded = data_bits + [0] * width
    _, crc_rem, enc_steps = poly_divmod_trace(padded, g)
    crc_str = bits_to_str(crc_rem)
    frame_bits = data_bits + crc_rem

    # Inject errors into transmitted frame
    clean_flips = sorted({p for p in (flip_positions or []) if 0 <= p < len(frame_bits)})
    received_bits = list(frame_bits)
    for p in clean_flips:
        received_bits[p] ^= 1

    _, rx_rem, rx_steps = poly_divmod_trace(received_bits, g)
    rx_rem_str = bits_to_str(rx_rem)
    is_valid = not any(rx_rem)

    # Burst length calculation
    burst_length = (clean_flips[-1] - clean_flips[0] + 1) if clean_flips else 0
    guaranteed_burst_detection = burst_length > 0 and burst_length <= width

    return {
        "standard": standard,
        "name": cfg["name"],
        "width": width,
        "generatorBits": cfg["generatorBits"],
        "generatorHex": hex(int(cfg["generatorBits"], 2)).upper(),
        "generatorPoly": poly_to_str(g),
        "inputMode": input_mode,
        "payload": payload,
        "dataBits": data_bits_str,
        "dataBitCount": len(data_bits_str),
        "crcBits": crc_str,
        "crcHex": f"0x{int(crc_str, 2):0{(width + 3) // 4}X}",
        "frameBits": bits_to_str(frame_bits),
        "frameLength": len(frame_bits),
        "errorPositions": clean_flips,
        "errorsInjected": len(clean_flips),
        "burstLength": burst_length,
        "guaranteedBurstDetection": guaranteed_burst_detection,
        "receivedBits": bits_to_str(received_bits),
        "receiverRemainderBits": rx_rem_str,
        "receiverRemainderHex": f"0x{int(rx_rem_str, 2):0{(width + 3) // 4}X}",
        "receiverRemainderPoly": poly_to_str(rx_rem),
        "isValid": is_valid,
        "status": (
            "VALID" if is_valid and not clean_flips
            else "UNDETECTED_ERROR" if is_valid and clean_flips
            else "ERROR_DETECTED"
        ),
        # Cap trace steps returned for large payloads so UI stays crisp
        "encodingTraceSteps": enc_steps[:40],
        "encodingTraceTotalSteps": len(enc_steps),
        "receiverTraceSteps": rx_steps[:40],
        "receiverTraceTotalSteps": len(rx_steps),
    }
