"""Hamming (7,4) and Extended Hamming (8,4) linear block codes over GF(2)."""

from __future__ import annotations
from typing import Dict, List, Tuple

from .gf2 import (
    bits_to_str,
    hamming_distance,
    hamming_weight,
    mat_is_zero,
    mat_mul,
    mat_transpose,
    mat_vec_mul,
    poly_from_bits,
    vec_add,
    vec_mat_mul,
)

# Systematic Hamming (7,4): G = [I_4 | P], H = [P^T | I_3]
# Bit order: [d1, d2, d3, d4, p1, p2, p3]
G_74: List[List[int]] = [
    [1, 0, 0, 0, 1, 1, 0],
    [0, 1, 0, 0, 1, 0, 1],
    [0, 0, 1, 0, 0, 1, 1],
    [0, 0, 0, 1, 1, 1, 1],
]

H_74: List[List[int]] = [
    [1, 1, 0, 1, 1, 0, 0],
    [1, 0, 1, 1, 0, 1, 0],
    [0, 1, 1, 1, 0, 0, 1],
]

# Extended (8,4) SEC-DED adds overall even-parity bit p0 at index 7
G_84: List[List[int]] = [
    row + [hamming_weight(row) & 1] for row in G_74
]

H_84: List[List[int]] = [
    row + [0] for row in H_74
] + [[1, 1, 1, 1, 1, 1, 1, 1]]


def _syndrome_map(H: List[List[int]]) -> Dict[Tuple[int, ...], int]:
    """Map each column of H to its bit index (0-based)."""
    HT = mat_transpose(H)
    return {tuple(col): idx for idx, col in enumerate(HT)}


SYNDROME_MAP_74 = _syndrome_map(H_74)
SYNDROME_MAP_84 = _syndrome_map(H_84)


def _all_codewords(G: List[List[int]]) -> List[dict]:
    words = []
    for m_int in range(16):
        m = [(m_int >> (3 - i)) & 1 for i in range(4)]
        c = vec_mat_mul(m, G)
        words.append({
            "message": bits_to_str(m),
            "codeword": bits_to_str(c),
            "weight": hamming_weight(c),
        })
    return words


def _min_distance(codewords: List[dict]) -> int:
    weights = [w["weight"] for w in codewords if w["weight"] > 0]
    return min(weights) if weights else 0


def _build_coset_table_74() -> List[dict]:
    """Construct the standard array (all 8 cosets of C in F_2^7)."""
    codewords = [[int(ch) for ch in w["codeword"]] for w in _all_codewords(G_74)]
    cosets = []
    # Coset leaders are 0 and the 7 weight-1 vectors
    leaders = [[0] * 7] + [[1 if j == i else 0 for j in range(7)] for i in range(7)]
    for idx, leader in enumerate(leaders):
        syn = mat_vec_mul(H_74, leader)
        sample_coset = [bits_to_str(vec_add(leader, c)) for c in codewords[:4]]
        cosets.append({
            "cosetIndex": idx,
            "syndrome": bits_to_str(syn),
            "cosetLeader": bits_to_str(leader),
            "leaderWeight": hamming_weight(leader),
            "errorPosition": None if idx == 0 else idx,
            "sampleMembers": sample_coset,
            "totalMembers": len(codewords),
        })
    return cosets


def get_structure(extended: bool = False) -> dict:
    G = G_84 if extended else G_74
    H = H_84 if extended else H_74
    codewords = _all_codewords(G)
    d_min = _min_distance(codewords)
    orthogonality = mat_mul(G, mat_transpose(H))
    weight_dist: Dict[str, int] = {}
    for w in codewords:
        k = str(w["weight"])
        weight_dist[k] = weight_dist.get(k, 0) + 1

    # Verify closure under GF(2) addition (vector subspace property)
    cw_set = {w["codeword"] for w in codewords}
    cw_vecs = [[int(ch) for ch in w["codeword"]] for w in codewords]
    is_linear_subspace = all(
        bits_to_str(vec_add(a, b)) in cw_set for a in cw_vecs for b in cw_vecs
    )

    return {
        "name": "Extended Hamming (8,4) SEC-DED" if extended else "Hamming (7,4) SEC",
        "extended": extended,
        "n": 8 if extended else 7,
        "k": 4,
        "dMin": d_min,
        "rate": 4 / (8 if extended else 7),
        "errorCorrectionCapability": (d_min - 1) // 2,
        "errorDetectionCapability": d_min - 1,
        "G": G,
        "H": H,
        "bitLabels": ["d₁", "d₂", "d₃", "d₄", "p₁", "p₂", "p₃", "p₀"] if extended else ["d₁", "d₂", "d₃", "d₄", "p₁", "p₂", "p₃"],
        "orthogonalityProduct": orthogonality,
        "gHtIsZero": mat_is_zero(orthogonality),
        "isLinearSubspace": is_linear_subspace,
        "weightDistribution": weight_dist,
        "codewords": codewords,
        "cosetTable": _build_coset_table_74() if not extended else [],
    }


def encode_and_decode(message_bits: str, error_positions: List[int] | None = None, extended: bool = False) -> dict:
    m = poly_from_bits(message_bits)
    if len(m) != 4:
        raise ValueError("Hamming message must be exactly 4 bits (e.g., '1011')")
    n = 8 if extended else 7
    G = G_84 if extended else G_74
    H = H_84 if extended else H_74
    syn_map = SYNDROME_MAP_84 if extended else SYNDROME_MAP_74

    # Encode: c = m * G mod 2
    codeword = vec_mat_mul(m, G)
    encoding_equations = []
    labels = ["d₁", "d₂", "d₃", "d₄", "p₁", "p₂", "p₃", "p₀"] if extended else ["d₁", "d₂", "d₃", "d₄", "p₁", "p₂", "p₃"]
    for col in range(n):
        terms = [f"d{r+1}({m[r]})" for r in range(4) if G[r][col] == 1]
        encoding_equations.append({
            "bit": labels[col],
            "index": col,
            "expression": " ⊕ ".join(terms),
            "value": codeword[col],
        })

    # Apply error vector e (0-based indices)
    error_vec = [0] * n
    clean_positions = sorted({p for p in (error_positions or []) if 0 <= p < n})
    for p in clean_positions:
        error_vec[p] = 1
    received = vec_add(codeword, error_vec)

    # Syndrome: s = H * r^T mod 2
    syndrome = mat_vec_mul(H, received)
    syndrome_equations = []
    for row_idx, h_row in enumerate(H):
        active = [f"{labels[j]}({received[j]})" for j in range(n) if h_row[j] == 1]
        syndrome_equations.append({
            "row": f"s{row_idx + 1}",
            "expression": " ⊕ ".join(active),
            "value": syndrome[row_idx],
        })

    # Decoding decision
    corrected = list(received)
    status = "VALID"
    status_detail = "Syndrome s = 0: received vector lies in the subspace C = Null(H)."
    corrected_index = None
    uncorrectable_detected = False

    if extended:
        base_syn = tuple(syndrome[:3])
        overall_parity = syndrome[3]
        if base_syn == (0, 0, 0) and overall_parity == 0:
            status = "VALID"
            status_detail = "Syndrome s = 0000: valid codeword in Extended Hamming (8,4)."
        elif overall_parity == 1:
            # Odd number of errors (treat as single-bit error)
            match = syn_map.get(tuple(syndrome))
            if match is not None:
                corrected_index = match
                corrected[match] ^= 1
                if match == 7:
                    status = "CORRECTED"
                    status_detail = f"Single-bit error located at overall parity bit p₀ (index 8). Flipped to recover codeword."
                else:
                    status = "CORRECTED"
                    status_detail = f"Syndrome matches column {match + 1} of H ({labels[match]}). Flipped bit {match + 1} to recover codeword."
            else:
                status = "DETECTED_UNCORRECTABLE"
                uncorrectable_detected = True
                status_detail = "Odd-weight multi-bit error detected; cannot uniquely correct."
        else:
            # base_syn != 0 and overall_parity == 0 -> even number of errors (>= 2)
            status = "DETECTED_UNCORRECTABLE"
            uncorrectable_detected = True
            status_detail = "Even-parity check p₀ = 0 with non-zero Hamming syndrome: double-bit error detected (SEC-DED)! Cannot correct unambiguously."
    else:
        syn_t = tuple(syndrome)
        if syn_t == (0, 0, 0):
            status = "VALID"
        else:
            match = syn_map.get(syn_t)
            if match is not None:
                corrected_index = match
                corrected[match] ^= 1
                status = "CORRECTED"
                status_detail = (
                    f"Syndrome s = {bits_to_str(syndrome)} matches column {match + 1} of H ({labels[match]}). "
                    f"Coset leader flips bit {match + 1}."
                )

    decoded_msg = corrected[:4]
    actual_match = decoded_msg == m
    if not actual_match and status == "CORRECTED":
        status = "MISCORRECTED"
        status_detail += (
            f" Warning: {len(clean_positions)} bits were flipped (exceeds t = 1), "
            f"so nearest-codeword decoding landed on a different codeword!"
        )
    elif not actual_match and status == "VALID":
        status = "UNDETECTED"
        status_detail = (
            f"Error vector e itself is a non-zero codeword (weight {hamming_weight(error_vec)} ≥ d_min = 3), "
            f"so s = H(c + e) = He = 0."
        )

    return {
        "scheme": "Extended Hamming (8,4)" if extended else "Hamming (7,4)",
        "extended": extended,
        "n": n,
        "k": 4,
        "bitLabels": labels,
        "G": G,
        "H": H,
        "message": bits_to_str(m),
        "codeword": bits_to_str(codeword),
        "errorVector": bits_to_str(error_vec),
        "errorPositions": clean_positions,
        "errorsInjected": len(clean_positions),
        "received": bits_to_str(received),
        "syndrome": bits_to_str(syndrome),
        "correctedIndex": corrected_index,
        "corrected": bits_to_str(corrected),
        "decodedMessage": bits_to_str(decoded_msg),
        "recoveredCorrectly": actual_match,
        "uncorrectableDetected": uncorrectable_detected,
        "status": status,
        "statusDetail": status_detail,
        "hammingDistanceReceived": hamming_distance(codeword, received),
        "encodingEquations": encoding_equations,
        "syndromeEquations": syndrome_equations,
    }


def encode_nibble(nibble: int) -> int:
    """Fast integer Hamming (7,4) encoder for bulk image channel simulation."""
    d1 = (nibble >> 3) & 1
    d2 = (nibble >> 2) & 1
    d3 = (nibble >> 1) & 1
    d4 = nibble & 1
    p1 = d1 ^ d2 ^ d4
    p2 = d1 ^ d3 ^ d4
    p3 = d2 ^ d3 ^ d4
    return (d1 << 6) | (d2 << 5) | (d3 << 4) | (d4 << 3) | (p1 << 2) | (p2 << 1) | p3


def decode_hamming74_int(cw: int) -> Tuple[int, bool]:
    """Fast integer Hamming (7,4) decoder. Returns (nibble, corrected_flag)."""
    d1 = (cw >> 6) & 1
    d2 = (cw >> 5) & 1
    d3 = (cw >> 4) & 1
    d4 = (cw >> 3) & 1
    p1 = (cw >> 2) & 1
    p2 = (cw >> 1) & 1
    p3 = cw & 1
    s1 = d1 ^ d2 ^ d4 ^ p1
    s2 = d1 ^ d3 ^ d4 ^ p2
    s3 = d2 ^ d3 ^ d4 ^ p3
    syn = (s1 << 2) | (s2 << 1) | s3
    corrected = False
    if syn != 0:
        # Lookup matches H_74 columns
        pos_map = {
            0b110: 6,  # d1
            0b101: 5,  # d2
            0b011: 4,  # d3
            0b111: 3,  # d4
            0b100: 2,  # p1
            0b010: 1,  # p2
            0b001: 0,  # p3
        }
        shift = pos_map.get(syn)
        if shift is not None:
            cw ^= (1 << shift)
            corrected = True
    return (cw >> 3) & 0xF, corrected
