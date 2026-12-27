"""FastAPI pure-algebra compute service for Algebraic Coding Theory Workbench.

Zero AI/ML: every endpoint executes deterministic group, ring, field, and linear
algebra operations over GF(2), F_2[x]/(x^n - 1), and GF(2^m).
"""

from __future__ import annotations
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from algebra import crc, cyclic, hamming, image_channel, reed_solomon
from algebra.gf2m import GaloisField2m, int_to_poly_str

app = FastAPI(
    title="AlgebraLab Pure-Algebra Compute API",
    version="1.0.0",
    description="Deterministic algebraic coding theory engine (no AI).",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HammingRequest(BaseModel):
    messageBits: str = Field(..., min_length=4, max_length=4, examples=["1011"])
    errorPositions: List[int] = Field(default_factory=list)
    extended: bool = False


class CyclicRequest(BaseModel):
    presetId: str = "cyclic_7_4"
    messageBits: str = "1011"
    errorPositions: List[int] = Field(default_factory=list)
    shiftAmount: int = 0


class CrcRequest(BaseModel):
    standard: str = "CRC-8"
    payload: str = "ALGEBRA"
    inputMode: str = "text"
    flipPositions: List[int] = Field(default_factory=list)


class CorruptionItem(BaseModel):
    index: int
    xorMask: int = 0xFF


class ReedSolomonRequest(BaseModel):
    message: str = "GALOIS-256"
    nsym: int = 4
    corruptions: List[CorruptionItem] = Field(default_factory=list)


class GfCalcRequest(BaseModel):
    m: int = 4
    a: int = 5
    b: int = 7


class ImageChannelRequest(BaseModel):
    pattern: str = "emblem"
    imageBase64: Optional[str] = None
    size: int = 32
    bitErrorRate: float = 0.02
    rsNsym: int = 6
    noiseMode: str = "bsc"
    seed: int = 42


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "algebralab-python-api",
        "aiUsed": False,
        "engine": "Pure algebraic structures over GF(2), F_2[x]/(x^n-1), and GF(2^m)",
    }


@app.get("/api/hamming/structure")
def hamming_structure(extended: bool = False):
    try:
        return hamming.get_structure(extended=extended)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/hamming/simulate")
def hamming_simulate(req: HammingRequest):
    try:
        return hamming.encode_and_decode(
            message_bits=req.messageBits,
            error_positions=req.errorPositions,
            extended=req.extended,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/cyclic/presets")
def cyclic_presets():
    return {"presets": cyclic.list_presets()}


@app.post("/api/cyclic/simulate")
def cyclic_simulate(req: CyclicRequest):
    try:
        return cyclic.run_cyclic(
            preset_id=req.presetId,
            message_bits=req.messageBits,
            error_positions=req.errorPositions,
            shift_amount=req.shiftAmount,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/crc/standards")
def crc_standards():
    return {"standards": crc.list_standards()}


@app.post("/api/crc/compute")
def crc_compute(req: CrcRequest):
    try:
        return crc.compute_crc(
            standard=req.standard,
            payload=req.payload,
            input_mode=req.inputMode,
            flip_positions=req.flipPositions,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/reed-solomon/simulate")
def rs_simulate(req: ReedSolomonRequest):
    try:
        return reed_solomon.run_reed_solomon(
            message=req.message,
            nsym=req.nsym,
            corruptions=[c.model_dump() for c in req.corruptions],
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/gf/explore")
def gf_explore(m: int = 3):
    try:
        if m not in (2, 3, 4):
            raise ValueError("m must be 2, 3, or 4")
        return GaloisField2m(m).explore()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/gf/calculate")
def gf_calculate(req: GfCalcRequest):
    try:
        if req.m not in (2, 3, 4, 8):
            raise ValueError("m must be 2, 3, 4, or 8")
        gf = GaloisField2m(req.m)
        a = req.a & (gf.order - 1)
        b = req.b & (gf.order - 1)
        sum_val = gf.add(a, b)
        prod_steps = gf.mul_polynomial_steps(a, b)
        inv_a = None if a == 0 else gf.inv(a)
        inv_b = None if b == 0 else gf.inv(b)
        div_ab = None if b == 0 else gf.div(a, b)
        return {
            "m": req.m,
            "order": gf.order,
            "primitivePolyStr": int_to_poly_str(gf.prim, "x"),
            "a": {"dec": a, "hex": hex(a), "bin": format(a, f"0{req.m}b"), "poly": int_to_poly_str(a, "α")},
            "b": {"dec": b, "hex": hex(b), "bin": format(b, f"0{req.m}b"), "poly": int_to_poly_str(b, "α")},
            "add": {"dec": sum_val, "hex": hex(sum_val), "bin": format(sum_val, f"0{req.m}b"), "poly": int_to_poly_str(sum_val, "α")},
            "mulSteps": prod_steps,
            "mul": {"dec": prod_steps["product"], "hex": hex(prod_steps["product"]), "bin": format(prod_steps["product"], f"0{req.m}b"), "poly": prod_steps["productPoly"]},
            "invA": None if inv_a is None else {"dec": inv_a, "hex": hex(inv_a), "bin": format(inv_a, f"0{req.m}b"), "poly": int_to_poly_str(inv_a, "α")},
            "invB": None if inv_b is None else {"dec": inv_b, "hex": hex(inv_b), "bin": format(inv_b, f"0{req.m}b"), "poly": int_to_poly_str(inv_b, "α")},
            "div": None if div_ab is None else {"dec": div_ab, "hex": hex(div_ab), "bin": format(div_ab, f"0{req.m}b"), "poly": int_to_poly_str(div_ab, "α")},
        }
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/image-channel/simulate")
def image_channel_simulate(req: ImageChannelRequest):
    try:
        return image_channel.run_image_channel(
            pattern=req.pattern,
            image_base64=req.imageBase64,
            size=req.size,
            bit_error_rate=req.bitErrorRate,
            rs_nsym=req.rsNsym,
            noise_mode=req.noiseMode,
            seed=req.seed,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
