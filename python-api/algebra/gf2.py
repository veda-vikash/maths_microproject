"""Pure arithmetic over GF(2) (F_2) vectors, matrices, and polynomials F_2[x]."""

from __future__ import annotations
from typing import List, Tuple


def vec_add(a: List[int], b: List[int]) -> List[int]:
    return [(x ^ y) & 1 for x, y in zip(a, b)]


def vec_dot(a: List[int], b: List[int]) -> int:
    acc = 0
    for x, y in zip(a, b):
        acc ^= (x & y)
    return acc & 1


def hamming_weight(v: List[int]) -> int:
    return sum(1 for x in v if x & 1)


def hamming_distance(a: List[int], b: List[int]) -> int:
    return sum(1 for x, y in zip(a, b) if (x ^ y) & 1)


def mat_mul(A: List[List[int]], B: List[List[int]]) -> List[List[int]]:
    rows = len(A)
    mid = len(A[0]) if rows else 0
    cols = len(B[0]) if B else 0
    if len(B) != mid:
        raise ValueError(f"Incompatible matrix shapes: {rows}x{mid} and {len(B)}x{cols}")
    result: List[List[int]] = []
    for i in range(rows):
        row = []
        for j in range(cols):
            acc = 0
            for k in range(mid):
                acc ^= (A[i][k] & B[k][j])
            row.append(acc & 1)
        result.append(row)
    return result


def mat_transpose(M: List[List[int]]) -> List[List[int]]:
    if not M:
        return []
    return [[M[r][c] for r in range(len(M))] for c in range(len(M[0]))]


def vec_mat_mul(v: List[int], M: List[List[int]]) -> List[int]:
    return mat_mul([v], M)[0]


def mat_vec_mul(M: List[List[int]], v: List[int]) -> List[int]:
    return [vec_dot(row, v) for row in M]


def mat_is_zero(M: List[List[int]]) -> bool:
    return all(x == 0 for row in M for x in row)


# --- Polynomials over GF(2), represented highest-degree FIRST: [1, 0, 1, 1] = x^3 + x + 1 ---

def poly_trim(p: List[int]) -> List[int]:
    idx = 0
    while idx < len(p) - 1 and (p[idx] & 1) == 0:
        idx += 1
    return [b & 1 for b in p[idx:]]


def poly_deg(p: List[int]) -> int:
    t = poly_trim(p)
    if len(t) == 1 and t[0] == 0:
        return -1
    return len(t) - 1


def poly_to_str(p: List[int], var: str = "x") -> str:
    t = poly_trim(p)
    if not any(t):
        return "0"
    deg = len(t) - 1
    terms = []
    for i, coeff in enumerate(t):
        if coeff & 1:
            power = deg - i
            if power == 0:
                terms.append("1")
            elif power == 1:
                terms.append(var)
            else:
                terms.append(f"{var}^{power}")
    return " + ".join(terms)


def poly_add(a: List[int], b: List[int]) -> List[int]:
    la, lb = len(a), len(b)
    n = max(la, lb)
    pa = [0] * (n - la) + [x & 1 for x in a]
    pb = [0] * (n - lb) + [x & 1 for x in b]
    return poly_trim([x ^ y for x, y in zip(pa, pb)])


def poly_mul(a: List[int], b: List[int]) -> List[int]:
    a_t, b_t = poly_trim(a), poly_trim(b)
    if a_t == [0] or b_t == [0]:
        return [0]
    res = [0] * (len(a_t) + len(b_t) - 1)
    for i, ca in enumerate(a_t):
        if ca:
            for j, cb in enumerate(b_t):
                if cb:
                    res[i + j] ^= 1
    return poly_trim(res)


def poly_divmod_trace(dividend: List[int], divisor: List[int]) -> Tuple[List[int], List[int], List[dict]]:
    """Polynomial long division over GF(2) returning (quotient, remainder, steps)."""
    div = poly_trim(divisor)
    if div == [0]:
        raise ValueError("Division by zero polynomial")
    deg_div = len(div) - 1
    work = [b & 1 for b in dividend]
    if len(work) < len(div):
        return [0], poly_trim(work), []

    quotient = [0] * (len(work) - deg_div)
    steps: List[dict] = []

    for i in range(len(work) - deg_div):
        if work[i] == 1:
            quotient[i] = 1
            before = "".join(str(b) for b in work)
            aligned = [0] * i + div + [0] * (len(work) - deg_div - i - 1)
            for j in range(len(div)):
                work[i + j] ^= div[j]
            after = "".join(str(b) for b in work)
            steps.append({
                "position": i,
                "power": len(work) - deg_div - 1 - i,
                "before": before,
                "xorWith": "".join(str(b) if i <= idx < i + len(div) else "." for idx, b in enumerate(aligned)),
                "after": after,
            })

    remainder = work[len(work) - deg_div:] if deg_div > 0 else [0]
    return poly_trim(quotient), [b & 1 for b in remainder], steps


def poly_from_bits(bits: str) -> List[int]:
    cleaned = bits.strip().replace(" ", "")
    if not cleaned or any(ch not in "01" for ch in cleaned):
        raise ValueError("Bit string must contain only '0' and '1'")
    return [int(ch) for ch in cleaned]


def bits_to_str(bits: List[int]) -> str:
    return "".join(str(b & 1) for b in bits)
