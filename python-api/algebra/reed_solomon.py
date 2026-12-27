"""Pure-Python Reed-Solomon codec over GF(2^8) = F_2[x]/(x^8+x^4+x^3+x^2+1).

Implements every step algebraically with zero third-party coding libraries:
- Polynomial encoding via generator g(x) = prod_{i=0}^{nsym-1} (x - alpha^i)
- Syndrome evaluation S_i = r(alpha^i)
- Berlekamp-Massey algorithm for error locator polynomial Lambda(x)
- Chien search for error positions
- Forney algorithm for error magnitudes
"""

from __future__ import annotations
from typing import Dict, List, Tuple

from .gf2m import GF256

gf = GF256


def _poly_scale(p: List[int], scalar: int) -> List[int]:
    return [gf.mul(c, scalar) for c in p]


def _poly_add(p: List[int], q: List[int]) -> List[int]:
    r = [0] * max(len(p), len(q))
    for i, c in enumerate(p):
        r[i + len(r) - len(p)] = c
    for i, c in enumerate(q):
        r[i + len(r) - len(q)] ^= c
    return r


def _poly_mul(p: List[int], q: List[int]) -> List[int]:
    r = [0] * (len(p) + len(q) - 1)
    for j, cq in enumerate(q):
        for i, cp in enumerate(p):
            r[i + j] ^= gf.mul(cp, cq)
    return r


def _poly_eval(p: List[int], x: int) -> int:
    """Horner's method evaluation over GF(2^8) (highest-degree first)."""
    y = p[0]
    for coeff in p[1:]:
        y = gf.mul(y, x) ^ coeff
    return y


def _poly_div(dividend: List[int], divisor: List[int]) -> Tuple[List[int], List[int]]:
    """Synthetic division over GF(2^8) assuming monic divisor."""
    out = list(dividend)
    for i in range(len(dividend) - (len(divisor) - 1)):
        coef = out[i]
        if coef != 0:
            for j in range(1, len(divisor)):
                if divisor[j] != 0:
                    out[i + j] ^= gf.mul(divisor[j], coef)
    separator = -(len(divisor) - 1)
    return out[:separator], out[separator:]


def generator_poly(nsym: int) -> List[int]:
    """Build g(x) = prod_{i=0}^{nsym-1} (x - alpha^i) over GF(2^8)."""
    g = [1]
    for i in range(nsym):
        g = _poly_mul(g, [1, gf.exp_table[i]])
    return g


def encode_bytes(msg: List[int], nsym: int) -> Tuple[List[int], List[int]]:
    if len(msg) + nsym > 255:
        raise ValueError("Reed-Solomon codeword length n = k + nsym cannot exceed 255 over GF(2^8).")
    gen = generator_poly(nsym)
    _, rem = _poly_div(msg + [0] * nsym, gen)
    return msg + rem, gen


def _syndromes(msg: List[int], nsym: int) -> List[int]:
    return [_poly_eval(msg, gf.exp_table[i]) for i in range(nsym)]


def _berlekamp_massey(synd: List[int]) -> List[int]:
    """Textbook Berlekamp-Massey algorithm over GF(2^8).

    Returns Lambda(x) highest-degree first with Lambda(0) = 1.
    """
    # Work in ascending degree order: C[k] is coeff of x^k
    C = [1]
    B = [1]
    L = 0
    m = 1
    b = 1
    for n in range(len(synd)):
        d = synd[n]
        for i in range(1, L + 1):
            if i < len(C):
                d ^= gf.mul(C[i], synd[n - i])
        if d == 0:
            m += 1
        else:
            T = list(C)
            coef = gf.div(d, b)
            # C(x) = C(x) + coef * x^m * B(x)
            needed = len(B) + m
            if len(C) < needed:
                C.extend([0] * (needed - len(C)))
            for i in range(len(B)):
                C[i + m] ^= gf.mul(coef, B[i])
            if 2 * L <= n:
                L = n + 1 - L
                B = T
                b = d
                m = 1
            else:
                m += 1
    # Convert to highest-degree first and trim leading zeros
    err_loc = C[::-1]
    while len(err_loc) > 1 and err_loc[0] == 0:
        err_loc.pop(0)
    return err_loc


def _chien_search(err_loc: List[int], n: int) -> List[int]:
    """Find 0-based byte indices of errors from roots X_k^-1 of Lambda(x)."""
    errs = len(err_loc) - 1
    err_pos = []
    for i in range(n):
        # Test alpha^{-i} = alpha^{255 - i} (since alpha^0 = 1)
        inv_root = gf.exp_table[(255 - i) % 255]
        if _poly_eval(err_loc, inv_root) == 0:
            err_pos.append(n - 1 - i)
    if len(err_pos) != errs:
        raise ValueError("Uncorrectable errors: error locator roots do not match degree.")
    return sorted(err_pos)


def _error_evaluator(synd: List[int], err_loc: List[int], nsym: int) -> List[int]:
    """Compute Omega(x) = S(x) * Lambda(x) mod x^nsym."""
    # synd is ascending [S_0, S_1, ...]; reverse to highest-degree first for _poly_mul
    s_poly = synd[::-1]
    prod = _poly_mul(s_poly, err_loc)
    return prod[-(nsym):]


def _forney(err_loc: List[int], synd: List[int], err_pos: List[int], n: int, nsym: int) -> Tuple[List[int], List[dict]]:
    """Compute error magnitudes using Forney's algorithm."""
    omega = _error_evaluator(synd, err_loc, nsym)
    # Coeff positions X_k = alpha^{n - 1 - pos}
    X = [gf.exp_table[n - 1 - p] for p in err_pos]
    X_len = len(X)
    details = []
    magnitudes = [0] * n

    for i, x_i in enumerate(X):
        x_i_inv = gf.inv(x_i)
        # Formal derivative Lambda'(X_i^-1) = X_i * prod_{j!=i}(1 - X_j * X_i^-1),
        # so the factor X_i cancels in Y_i = X_i * Omega(X_i^-1) / Lambda'(X_i^-1)
        denom = 1
        for j in range(X_len):
            if j != i:
                denom = gf.mul(denom, 1 ^ gf.mul(x_i_inv, X[j]))
        if denom == 0:
            raise ValueError("Zero denominator in Forney algorithm.")
        num = _poly_eval(omega, x_i_inv)
        mag = gf.div(num, denom)
        magnitudes[err_pos[i]] = mag
        details.append({
            "index": err_pos[i],
            "powerIndex": n - 1 - err_pos[i],
            "locatorXi": hex(x_i),
            "omegaVal": hex(num),
            "derivativeVal": hex(denom),
            "magnitude": mag,
            "magnitudeHex": f"0x{mag:02X}",
        })
    return magnitudes, details


def decode_bytes(received: List[int], nsym: int) -> dict:
    """Decode a Reed-Solomon codeword; returns detailed algebraic trace."""
    n = len(received)
    synd = _syndromes(received, nsym)
    if max(synd) == 0:
        return {
            "status": "VALID",
            "syndromes": synd,
            "errorLocator": [1],
            "errorPositions": [],
            "forneyDetails": [],
            "corrected": list(received),
            "decodedMessage": list(received[: n - nsym]),
            "errorsCorrected": 0,
        }

    try:
        err_loc = _berlekamp_massey(synd)
        num_errors = len(err_loc) - 1
        if num_errors * 2 > nsym:
            return {
                "status": "UNCORRECTABLE",
                "reason": f"Locator degree ({num_errors}) exceeds correction capacity t = {nsym // 2}.",
                "syndromes": synd,
                "errorLocator": err_loc,
                "errorPositions": [],
                "forneyDetails": [],
                "corrected": list(received),
                "decodedMessage": list(received[: n - nsym]),
                "errorsCorrected": 0,
            }
        err_pos = _chien_search(err_loc, n)
        mags, forney_details = _forney(err_loc, synd, err_pos, n, nsym)
        corrected = [received[i] ^ mags[i] for i in range(n)]
        check_synd = _syndromes(corrected, nsym)
        if max(check_synd) != 0:
            return {
                "status": "UNCORRECTABLE",
                "reason": "Post-correction syndrome check S(x) ≠ 0; too many symbol errors.",
                "syndromes": synd,
                "postSyndromes": check_synd,
                "errorLocator": err_loc,
                "errorPositions": err_pos,
                "forneyDetails": forney_details,
                "corrected": list(received),
                "decodedMessage": list(received[: n - nsym]),
                "errorsCorrected": 0,
            }
        return {
            "status": "CORRECTED",
            "syndromes": synd,
            "postSyndromes": check_synd,
            "errorLocator": err_loc,
            "errorPositions": err_pos,
            "forneyDetails": forney_details,
            "corrected": corrected,
            "decodedMessage": corrected[: n - nsym],
            "errorsCorrected": len(err_pos),
        }
    except Exception as exc:
        return {
            "status": "UNCORRECTABLE",
            "reason": str(exc),
            "syndromes": synd,
            "errorLocator": [],
            "errorPositions": [],
            "forneyDetails": [],
            "corrected": list(received),
            "decodedMessage": list(received[: n - nsym]),
            "errorsCorrected": 0,
        }


def _poly_hex_str(p: List[int]) -> str:
    """Format polynomial with GF(2^8) hex coefficients, highest degree first."""
    terms = []
    deg = len(p) - 1
    for i, c in enumerate(p):
        if c == 0:
            continue
        pw = deg - i
        if pw == 0:
            terms.append(f"0x{c:02X}")
        elif pw == 1:
            terms.append(f"0x{c:02X}·x")
        else:
            terms.append(f"0x{c:02X}·x^{pw}")
    return " + ".join(terms) if terms else "0"


def _fmt_char(b: int) -> str:
    return chr(b) if 32 <= b <= 126 else "·"


def run_reed_solomon(
    message: str,
    nsym: int = 4,
    corruptions: List[dict] | None = None,
) -> dict:
    if not message:
        raise ValueError("Message cannot be empty.")
    if nsym < 2 or nsym > 16 or nsym % 2 != 0:
        raise ValueError("Number of parity symbols (2t) must be an even integer between 2 and 16.")
    msg_bytes = list(message.encode("utf-8"))
    if len(msg_bytes) > 64:
        raise ValueError("Interactive message must be at most 64 UTF-8 bytes.")

    codeword, gen = encode_bytes(msg_bytes, nsym)
    n = len(codeword)
    k = len(msg_bytes)
    t = nsym // 2

    received = list(codeword)
    applied_corruptions = []
    for item in (corruptions or []):
        idx = int(item.get("index", -1))
        mask = int(item.get("xorMask", 0xFF)) & 0xFF
        if 0 <= idx < n and mask != 0:
            before = received[idx]
            received[idx] ^= mask
            applied_corruptions.append({
                "index": idx,
                "beforeHex": f"0x{before:02X}",
                "xorMaskHex": f"0x{mask:02X}",
                "afterHex": f"0x{received[idx]:02X}",
            })

    dec = decode_bytes(received, nsym)
    decoded_bytes = dec["decodedMessage"]
    recovered_exact = decoded_bytes == msg_bytes
    decoded_text = bytes(decoded_bytes).decode("utf-8", errors="replace")

    return {
        "field": "GF(2⁸) = F₂[x] / (x⁸ + x⁴ + x³ + x² + 1)",
        "primitivePoly": "0x11D",
        "n": n,
        "k": k,
        "nsym": nsym,
        "t": t,
        "rate": round(k / n, 4),
        "message": message,
        "generatorPolyHex": [f"0x{c:02X}" for c in gen],
        "generatorPolyStr": _poly_hex_str(gen),
        "codeword": [
            {
                "index": i,
                "role": "data" if i < k else "parity",
                "original": codeword[i],
                "originalHex": f"0x{codeword[i]:02X}",
                "originalChar": _fmt_char(codeword[i]) if i < k else "—",
                "received": received[i],
                "receivedHex": f"0x{received[i]:02X}",
                "receivedChar": _fmt_char(received[i]) if i < k else "—",
                "corrected": dec["corrected"][i],
                "correctedHex": f"0x{dec['corrected'][i]:02X}",
                "correctedChar": _fmt_char(dec["corrected"][i]) if i < k else "—",
                "corrupted": received[i] != codeword[i],
                "wasFixed": dec["corrected"][i] != received[i],
            }
            for i in range(n)
        ],
        "appliedCorruptions": applied_corruptions,
        "symbolsCorrupted": sum(1 for a, b in zip(codeword, received) if a != b),
        "syndromes": [
            {"index": i, "value": s, "hex": f"0x{s:02X}"}
            for i, s in enumerate(dec["syndromes"])
        ],
        "errorLocatorCoeffs": [f"0x{c:02X}" for c in dec["errorLocator"]],
        "errorLocatorStr": _poly_hex_str(dec["errorLocator"]) if dec["errorLocator"] else "—",
        "errorPositions": dec["errorPositions"],
        "forneyDetails": dec["forneyDetails"],
        "status": dec["status"],
        "reason": dec.get("reason"),
        "errorsCorrected": dec["errorsCorrected"],
        "decodedText": decoded_text,
        "recoveredCorrectly": recovered_exact,
    }
