"""Cyclic codes over the quotient ring F_2[x] / (x^n - 1)."""

from __future__ import annotations
from typing import Dict, List

from .gf2 import (
    bits_to_str,
    poly_add,
    poly_divmod_trace,
    poly_from_bits,
    poly_mul,
    poly_to_str,
    poly_trim,
)

PRESET_CYCLIC_CODES: Dict[str, dict] = {
    "cyclic_7_4": {
        "id": "cyclic_7_4",
        "name": "(7,4) Cyclic Hamming",
        "n": 7,
        "k": 4,
        "generatorBits": "1011",  # x^3 + x + 1
        "description": "Single-error-correcting cyclic code; ideal ⟨x³ + x + 1⟩ in F₂[x]/(x⁷ − 1).",
    },
    "cyclic_7_3": {
        "id": "cyclic_7_3",
        "name": "(7,3) Cyclic Simplex/Dual",
        "n": 7,
        "k": 3,
        "generatorBits": "11101",  # x^4 + x^3 + x^2 + 1
        "description": "Dual of (7,4) Hamming code; minimum distance d = 4.",
    },
    "bch_15_11": {
        "id": "bch_15_11",
        "name": "(15,11) BCH / Hamming",
        "n": 15,
        "k": 11,
        "generatorBits": "10011",  # x^4 + x + 1
        "description": "Single-error-correcting primitive BCH code over F₂[x]/(x¹⁵ − 1).",
    },
    "bch_15_7": {
        "id": "bch_15_7",
        "name": "(15,7) BCH (t = 2)",
        "n": 15,
        "k": 7,
        "generatorBits": "111010001",  # x^8 + x^7 + x^6 + x^4 + 1
        "description": "Double-error-correcting BCH code over F₂[x]/(x¹⁵ − 1), d_min = 5.",
    },
}


def _xn_minus_1(n: int) -> List[int]:
    return [1] + [0] * (n - 1) + [1]


def list_presets() -> List[dict]:
    items = []
    for preset in PRESET_CYCLIC_CODES.values():
        g = poly_from_bits(preset["generatorBits"])
        h, rem, _ = poly_divmod_trace(_xn_minus_1(preset["n"]), g)
        items.append({
            **preset,
            "generatorPoly": poly_to_str(g),
            "parityCheckBits": bits_to_str(h),
            "parityCheckPoly": poly_to_str(h),
            "dividesXnMinus1": not any(rem),
        })
    return items


def run_cyclic(preset_id: str, message_bits: str, error_positions: List[int] | None = None, shift_amount: int = 0) -> dict:
    if preset_id not in PRESET_CYCLIC_CODES:
        raise ValueError(f"Unknown preset '{preset_id}'. Choose from {list(PRESET_CYCLIC_CODES.keys())}")
    cfg = PRESET_CYCLIC_CODES[preset_id]
    n, k = cfg["n"], cfg["k"]
    r = n - k

    msg = poly_from_bits(message_bits)
    if len(msg) != k:
        raise ValueError(f"{cfg['name']} requires a {k}-bit message (got {len(msg)} bits)")

    g = poly_from_bits(cfg["generatorBits"])
    xn1 = _xn_minus_1(n)
    h, factor_rem, _ = poly_divmod_trace(xn1, g)
    if any(factor_rem):
        raise ValueError("Generator polynomial does not divide x^n - 1 over GF(2)")

    # Systematic encoding: c(x) = x^(n-k)*m(x) + (x^(n-k)*m(x) mod g(x))
    shifted_msg = msg + [0] * r
    enc_q, enc_rem, enc_steps = poly_divmod_trace(shifted_msg, g)
    codeword = msg + enc_rem

    # Check cyclic shift closure property in F_2[x]/(x^n - 1)
    eff_shift = shift_amount % n
    shifted_cw = codeword[eff_shift:] + codeword[:eff_shift]
    _, shift_syn, _ = poly_divmod_trace(shifted_cw, g)
    shift_is_valid = not any(shift_syn)

    # Apply error polynomial e(x)
    error_vec = [0] * n
    clean_positions = sorted({p for p in (error_positions or []) if 0 <= p < n})
    for p in clean_positions:
        error_vec[p] = 1
    received = poly_add(codeword, error_vec)
    received = [0] * (n - len(received)) + received if len(received) < n else received

    # Syndrome polynomial s(x) = r(x) mod g(x)
    syn_q, syn_rem, syn_steps = poly_divmod_trace(received, g)
    is_valid = not any(syn_rem)

    # Verify check polynomial identity: c(x) * h(x) ≡ 0 mod (x^n - 1)
    prod_ch = poly_mul(codeword, h)
    _, ch_rem, _ = poly_divmod_trace(prod_ch, xn1)

    return {
        "preset": {
            "id": cfg["id"],
            "name": cfg["name"],
            "n": n,
            "k": k,
            "r": r,
            "description": cfg["description"],
        },
        "generatorBits": bits_to_str(g),
        "generatorPoly": poly_to_str(g),
        "parityCheckBits": bits_to_str(h),
        "parityCheckPoly": poly_to_str(h),
        "ringLabel": f"F₂[x] / (x^{n} − 1)",
        "dividesXnMinus1": True,
        "messageBits": bits_to_str(msg),
        "messagePoly": poly_to_str(msg),
        "shiftedMessageBits": bits_to_str(shifted_msg),
        "shiftedMessagePoly": poly_to_str(shifted_msg),
        "encodingQuotientPoly": poly_to_str(enc_q),
        "parityBits": bits_to_str(enc_rem),
        "parityPoly": poly_to_str(enc_rem),
        "encodingSteps": enc_steps,
        "codewordBits": bits_to_str(codeword),
        "codewordPoly": poly_to_str(codeword),
        "chModXnMinus1IsZero": not any(ch_rem),
        "cyclicShiftAmount": eff_shift,
        "shiftedCodewordBits": bits_to_str(shifted_cw),
        "shiftedCodewordPoly": poly_to_str(shifted_cw),
        "shiftedCodewordInIdeal": shift_is_valid,
        "errorPositions": clean_positions,
        "errorBits": bits_to_str(error_vec),
        "errorPoly": poly_to_str(error_vec),
        "receivedBits": bits_to_str(received),
        "receivedPoly": poly_to_str(received),
        "syndromeQuotientPoly": poly_to_str(syn_q),
        "syndromeBits": bits_to_str(syn_rem),
        "syndromePoly": poly_to_str(syn_rem),
        "syndromeSteps": syn_steps,
        "isValid": is_valid,
        "status": (
            "VALID" if is_valid and not clean_positions
            else "UNDETECTED_ERROR" if is_valid and clean_positions
            else "ERROR_DETECTED"
        ),
        "allCyclicShifts": [
            {
                "shift": s,
                "bits": bits_to_str(codeword[s:] + codeword[:s]),
                "valid": not any(poly_divmod_trace(codeword[s:] + codeword[:s], g)[1]),
            }
            for s in range(n)
        ],
    }
