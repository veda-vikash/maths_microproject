"""Real noisy image channel comparing Uncoded vs Hamming(7,4) vs Reed-Solomon GF(2^8).

Zero AI/ML: uses deterministic NumPy patterns or uploaded images, seeded BSC noise,
and the exact pure-Python algebraic codecs in this package.
"""

from __future__ import annotations
import base64
import io
import math
import time
from typing import Tuple

import numpy as np
from PIL import Image, ImageDraw

from .hamming import decode_hamming74_int, encode_nibble
from .reed_solomon import decode_bytes as rs_decode_bytes
from .reed_solomon import encode_bytes as rs_encode_bytes


def _generate_pattern(pattern: str, size: int = 32) -> np.ndarray:
    """Create crisp deterministic grayscale test patterns (no AI)."""
    if pattern == "checkerboard":
        grid = np.zeros((size, size), dtype=np.uint8)
        block = max(2, size // 8)
        for y in range(size):
            for x in range(size):
                if ((y // block) + (x // block)) % 2 == 0:
                    grid[y, x] = 240
                else:
                    grid[y, x] = 28
        return grid
    if pattern == "gradient_rings":
        yy, xx = np.mgrid[0:size, 0:size]
        cx = (size - 1) / 2.0
        cy = (size - 1) / 2.0
        dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
        vals = (np.cos(dist * 0.85) * 0.5 + 0.5) * 235 + 10
        return vals.astype(np.uint8)
    # Default: geometric emblem + crisp "GF" glyph
    img = Image.new("L", (size, size), color=248)
    draw = ImageDraw.Draw(img)
    draw.rectangle([2, 2, size - 3, size - 3], outline=24, width=2)
    draw.ellipse([7, 7, size - 8, size - 8], fill=32, outline=120, width=1)
    draw.line([0, size // 2, size, size // 2], fill=248, width=2)
    draw.line([size // 2, 0, size // 2, size], fill=248, width=2)
    draw.rectangle([size // 2 - 4, size // 2 - 4, size // 2 + 4, size // 2 + 4], fill=240)
    return np.array(img, dtype=np.uint8)


def _decode_uploaded_image(b64_data: str, size: int = 32) -> np.ndarray:
    if "," in b64_data:
        b64_data = b64_data.split(",", 1)[1]
    raw = base64.b64decode(b64_data)
    img = Image.open(io.BytesIO(raw)).convert("L").resize((size, size), Image.Resampling.BILINEAR)
    return np.array(img, dtype=np.uint8)


def _array_to_png_data_url(arr: np.ndarray) -> str:
    img = Image.fromarray(arr.astype(np.uint8), mode="L")
    # Upscale nearest-neighbor so pixels look crisp on white background
    big = img.resize((224, 224), Image.Resampling.NEAREST)
    buf = io.BytesIO()
    big.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _psnr(orig: np.ndarray, recon: np.ndarray) -> float | None:
    diff = orig.astype(np.float64) - recon.astype(np.float64)
    mse = float(np.mean(diff ** 2))
    if mse == 0.0:
        return None  # Infinite (exact lossless recovery)
    return round(10.0 * math.log10((255.0 ** 2) / mse), 2)


def _bit_errors(a: bytes, b: bytes) -> int:
    total = 0
    for x, y in zip(a, b):
        total += (x ^ y).bit_count()
    return total


def _flip_bits_in_bytes(data: bytearray, bit_prob: float, rng: np.random.Generator) -> int:
    """Flip each bit independently with probability bit_prob (BSC model)."""
    n_bits = len(data) * 8
    flips = rng.random(n_bits) < bit_prob
    flip_count = int(flips.sum())
    if flip_count == 0:
        return 0
    indices = np.flatnonzero(flips)
    for bit_idx in indices:
        byte_idx = int(bit_idx) >> 3
        bit_pos = 7 - (int(bit_idx) & 7)
        data[byte_idx] ^= (1 << bit_pos)
    return flip_count


def _flip_burst_in_bytes(data: bytearray, num_bursts: int, burst_len_bits: int, rng: np.random.Generator) -> int:
    total_bits = len(data) * 8
    flipped = 0
    for _ in range(num_bursts):
        start = int(rng.integers(0, max(1, total_bits - burst_len_bits)))
        for offset in range(burst_len_bits):
            bit_idx = start + offset
            if bit_idx < total_bits:
                data[bit_idx >> 3] ^= (1 << (7 - (bit_idx & 7)))
                flipped += 1
    return flipped


def run_image_channel(
    pattern: str = "emblem",
    image_base64: str | None = None,
    size: int = 32,
    bit_error_rate: float = 0.02,
    rs_nsym: int = 6,
    noise_mode: str = "bsc",
    seed: int = 42,
) -> dict:
    size = 24 if size <= 24 else 32
    bit_error_rate = max(0.0, min(0.20, float(bit_error_rate)))
    if rs_nsym not in (2, 4, 6, 8):
        rs_nsym = 6

    orig_arr = _decode_uploaded_image(image_base64, size) if image_base64 else _generate_pattern(pattern, size)
    orig_bytes = orig_arr.tobytes()
    total_bytes = len(orig_bytes)
    total_bits = total_bytes * 8

    # 1) Uncoded channel
    rng_u = np.random.default_rng(seed)
    t0 = time.perf_counter()
    uncoded_buf = bytearray(orig_bytes)
    if noise_mode == "burst":
        burst_count = max(1, int(round(bit_error_rate * 250)))
        u_channel_flips = _flip_burst_in_bytes(uncoded_buf, burst_count, 8, rng_u)
    else:
        u_channel_flips = _flip_bits_in_bytes(uncoded_buf, bit_error_rate, rng_u)
    uncoded_arr = np.frombuffer(bytes(uncoded_buf), dtype=np.uint8).reshape((size, size))
    u_ms = round((time.perf_counter() - t0) * 1000, 2)
    u_post_bit_errs = _bit_errors(orig_bytes, bytes(uncoded_buf))

    # 2) Hamming (7,4) channel (two 7-bit codewords per pixel byte)
    rng_h = np.random.default_rng(seed + 101)
    t1 = time.perf_counter()
    ham_encoded = []
    for byte_val in orig_bytes:
        ham_encoded.append(encode_nibble((byte_val >> 4) & 0xF))
        ham_encoded.append(encode_nibble(byte_val & 0xF))
    h_total_tx_bits = len(ham_encoded) * 7
    h_flips = rng_h.random(h_total_tx_bits) < bit_error_rate
    h_channel_flips = int(h_flips.sum())
    if noise_mode == "burst":
        h_flips[:] = False
        burst_count = max(1, int(round(bit_error_rate * 250)))
        for _ in range(burst_count):
            start = int(rng_h.integers(0, max(1, h_total_tx_bits - 8)))
            h_flips[start : start + 8] = True
        h_channel_flips = int(h_flips.sum())

    # Apply bit flips per 7-bit codeword
    h_decoded = bytearray()
    h_corrections = 0
    for i in range(0, len(ham_encoded), 2):
        hi_cw = ham_encoded[i]
        lo_cw = ham_encoded[i + 1]
        base_hi = i * 7
        base_lo = (i + 1) * 7
        for b in range(7):
            if h_flips[base_hi + b]:
                hi_cw ^= (1 << (6 - b))
            if h_flips[base_lo + b]:
                lo_cw ^= (1 << (6 - b))
        hi_nib, c1 = decode_hamming74_int(hi_cw)
        lo_nib, c2 = decode_hamming74_int(lo_cw)
        h_corrections += int(c1) + int(c2)
        h_decoded.append((hi_nib << 4) | lo_nib)
    h_arr = np.frombuffer(bytes(h_decoded), dtype=np.uint8).reshape((size, size))
    h_ms = round((time.perf_counter() - t1) * 1000, 2)
    h_post_bit_errs = _bit_errors(orig_bytes, bytes(h_decoded))

    # 3) Reed-Solomon GF(2^8) channel (chunk row-by-row with k = size bytes per block)
    rng_r = np.random.default_rng(seed + 202)
    t2 = time.perf_counter()
    rs_decoded = bytearray()
    rs_blocks_total = 0
    rs_blocks_perfect = 0
    rs_blocks_uncorrectable = 0
    rs_symbols_fixed = 0
    rs_channel_flips = 0
    rs_total_tx_bits = 0
    for row in range(size):
        block_msg = [int(x) for x in orig_arr[row, :]]
        cw, _ = rs_encode_bytes(block_msg, rs_nsym)
        cw_buf = bytearray(cw)
        rs_total_tx_bits += len(cw_buf) * 8
        if noise_mode == "burst":
            burst_count = 1 if (bit_error_rate > 0 and row % max(1, int(round(1.0 / max(0.05, bit_error_rate * 20)))) == 0) else 0
            rs_channel_flips += _flip_burst_in_bytes(cw_buf, burst_count, 8, rng_r)
        else:
            rs_channel_flips += _flip_bits_in_bytes(cw_buf, bit_error_rate, rng_r)
        dec = rs_decode_bytes(list(cw_buf), rs_nsym)
        rs_blocks_total += 1
        if dec["status"] in ("VALID", "CORRECTED"):
            rs_symbols_fixed += dec["errorsCorrected"]
            if dec["decodedMessage"] == block_msg:
                rs_blocks_perfect += 1
        else:
            rs_blocks_uncorrectable += 1
        rs_decoded.extend(dec["decodedMessage"])
    rs_arr = np.frombuffer(bytes(rs_decoded), dtype=np.uint8).reshape((size, size))
    rs_ms = round((time.perf_counter() - t2) * 1000, 2)
    rs_post_bit_errs = _bit_errors(orig_bytes, bytes(rs_decoded))

    return {
        "size": size,
        "pattern": "uploaded" if image_base64 else pattern,
        "noiseMode": noise_mode,
        "bitErrorRateInput": bit_error_rate,
        "seed": seed,
        "rsNsym": rs_nsym,
        "rsT": rs_nsym // 2,
        "originalBytes": total_bytes,
        "originalBits": total_bits,
        "images": {
            "original": _array_to_png_data_url(orig_arr),
            "uncoded": _array_to_png_data_url(uncoded_arr),
            "hamming": _array_to_png_data_url(h_arr),
            "reedSolomon": _array_to_png_data_url(rs_arr),
        },
        "metrics": {
            "uncoded": {
                "name": "Uncoded Raw",
                "codeRate": 1.0,
                "txBits": total_bits,
                "channelBitFlips": u_channel_flips,
                "postDecodeBitErrors": u_post_bit_errs,
                "postBer": round(u_post_bit_errs / total_bits, 5),
                "psnrDb": _psnr(orig_arr, uncoded_arr),
                "perfectRecovery": u_post_bit_errs == 0,
                "latencyMs": u_ms,
            },
            "hamming": {
                "name": "Hamming (7,4)",
                "codeRate": round(4 / 7, 4),
                "txBits": h_total_tx_bits,
                "channelBitFlips": h_channel_flips,
                "codewordsCorrected": h_corrections,
                "postDecodeBitErrors": h_post_bit_errs,
                "postBer": round(h_post_bit_errs / total_bits, 5),
                "psnrDb": _psnr(orig_arr, h_arr),
                "perfectRecovery": h_post_bit_errs == 0,
                "latencyMs": h_ms,
            },
            "reedSolomon": {
                "name": f"Reed-Solomon ({size + rs_nsym},{size})",
                "codeRate": round(size / (size + rs_nsym), 4),
                "txBits": rs_total_tx_bits,
                "channelBitFlips": rs_channel_flips,
                "blocksTotal": rs_blocks_total,
                "blocksPerfect": rs_blocks_perfect,
                "blocksUncorrectable": rs_blocks_uncorrectable,
                "symbolsCorrected": rs_symbols_fixed,
                "postDecodeBitErrors": rs_post_bit_errs,
                "postBer": round(rs_post_bit_errs / total_bits, 5),
                "psnrDb": _psnr(orig_arr, rs_arr),
                "perfectRecovery": rs_post_bit_errs == 0,
                "latencyMs": rs_ms,
            },
        },
    }
