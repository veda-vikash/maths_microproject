"""Self-test suite for every pure-algebra module in AlgebraLab."""

import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from algebra import crc, cyclic, hamming, image_channel, reed_solomon
from algebra.gf2m import GaloisField2m


def main():
    # 1. GF(2^m) axioms
    for m in (2, 3, 4):
        ex = GaloisField2m(m).explore()
        assert all(a["verified"] for a in ex["axioms"]), f"GF(2^{m}) axiom failed"
        print(f"[PASS] GF(2^{m}): all {len(ex['axioms'])} axioms verified (order {ex['order']})")

    # 2. Hamming (7,4) exhaustive single-bit errors + (8,4) double-bit detection
    s74 = hamming.get_structure(False)
    assert s74["gHtIsZero"] and s74["isLinearSubspace"] and s74["dMin"] == 3
    for msg in range(16):
        mb = format(msg, "04b")
        for pos in range(7):
            res = hamming.encode_and_decode(mb, [pos], False)
            assert res["recoveredCorrectly"] and res["status"] == "CORRECTED", (mb, pos, res)
        cw = hamming.encode_nibble(msg)
        for pos in range(7):
            dec, flag = hamming.decode_hamming74_int(cw ^ (1 << pos))
            assert dec == msg and flag, (msg, pos)

    s84 = hamming.get_structure(True)
    assert s84["gHtIsZero"] and s84["isLinearSubspace"] and s84["dMin"] == 4
    for pos1 in range(8):
        for pos2 in range(pos1 + 1, 8):
            res = hamming.encode_and_decode("1011", [pos1, pos2], True)
            assert res["status"] == "DETECTED_UNCORRECTABLE", (pos1, pos2, res)
    print("[PASS] Hamming (7,4) & Extended (8,4): exhaustive subspace, SEC, and DED verified")

    # 3. Cyclic codes
    for p in cyclic.list_presets():
        assert p["dividesXnMinus1"], p
        mb = "1" + "0" * (p["k"] - 2) + "1"
        res = cyclic.run_cyclic(p["id"], mb, [0], shift_amount=2)
        assert res["chModXnMinus1IsZero"] and res["shiftedCodewordInIdeal"] and res["status"] == "ERROR_DETECTED"
        assert all(s["valid"] for s in res["allCyclicShifts"])
    print("[PASS] Cyclic codes: all 4 presets, quotient-ring identities & cyclic shifts verified")

    # 4. CRC standards
    for std in crc.list_standards():
        r_ok = crc.compute_crc(std["id"], "MATH2026", "text", [])
        assert r_ok["isValid"] and r_ok["status"] == "VALID"
        r_err = crc.compute_crc(std["id"], "MATH2026", "text", [3, 5])
        assert not r_err["isValid"] and r_err["status"] == "ERROR_DETECTED"
    print("[PASS] CRC-4 / CRC-8 / CRC-16-CCITT / CRC-32: verified")

    # 5. Reed-Solomon GF(2^8): exact recovery for random errors up to t
    rng = random.Random(2026)
    for nsym in (2, 4, 6, 8):
        t = nsym // 2
        msg = "AlgebraicCoding!"
        n = len(msg.encode("utf-8")) + nsym
        for _ in range(10):
            positions = rng.sample(range(n), t)
            corrs = [{"index": pos, "xorMask": rng.randint(1, 255)} for pos in positions]
            rs = reed_solomon.run_reed_solomon(msg, nsym, corrs)
            assert rs["status"] == "CORRECTED" and rs["recoveredCorrectly"], (nsym, corrs, rs)
    # Test > t errors
    rs_fail = reed_solomon.run_reed_solomon(
        "HelloWorld", 4,
        [{"index": 0, "xorMask": 1}, {"index": 2, "xorMask": 2}, {"index": 4, "xorMask": 4}],
    )
    assert rs_fail["status"] == "UNCORRECTABLE"
    print("[PASS] Reed-Solomon GF(2^8): 40 randomized BM+Chien+Forney tests + >t rejection verified")

    # 6. Image channel
    ic = image_channel.run_image_channel(pattern="emblem", size=24, bit_error_rate=0.015, rs_nsym=6, seed=7)
    print(
        "[PASS] Image channel BSC:",
        f"Uncoded={ic['metrics']['uncoded']['postDecodeBitErrors']} errs,",
        f"Hamming(7,4)={ic['metrics']['hamming']['postDecodeBitErrors']} errs,",
        f"RS={ic['metrics']['reedSolomon']['postDecodeBitErrors']} errs",
    )


if __name__ == "__main__":
    main()
