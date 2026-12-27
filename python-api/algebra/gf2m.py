"""General Galois Field GF(2^m) construction, arithmetic, tables, and axiom verification."""

from __future__ import annotations
from typing import Dict, List

from .gf2 import poly_to_str

# Standard primitive polynomials over GF(2) (integer bitmask, highest bit = x^m)
PRIMITIVE_POLYS: Dict[int, int] = {
    2: 0b111,        # x^2 + x + 1
    3: 0b1011,       # x^3 + x + 1
    4: 0b10011,      # x^4 + x + 1
    8: 0b100011101,  # x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
}


def int_to_poly_str(val: int, var: str = "x") -> str:
    if val == 0:
        return "0"
    bits = [int(b) for b in bin(val)[2:]]
    return poly_to_str(bits, var=var)


class GaloisField2m:
    """Real implementation of GF(2^m) = F_2[x] / (p(x))."""

    def __init__(self, m: int, primitive_poly: int | None = None):
        if m not in PRIMITIVE_POLYS and primitive_poly is None:
            raise ValueError(f"Unsupported degree m={m}. Choose from {sorted(PRIMITIVE_POLYS.keys())}")
        self.m = m
        self.order = 1 << m
        self.prim = primitive_poly if primitive_poly is not None else PRIMITIVE_POLYS[m]
        self.exp_table: List[int] = [0] * (2 * (self.order - 1))
        self.log_table: List[int] = [-1] * self.order

        x = 1
        for i in range(self.order - 1):
            self.exp_table[i] = x
            self.log_table[x] = i
            x <<= 1
            if x & self.order:
                x ^= self.prim
        for i in range(self.order - 1, len(self.exp_table)):
            self.exp_table[i] = self.exp_table[i - (self.order - 1)]

    def add(self, a: int, b: int) -> int:
        return (a ^ b) & (self.order - 1)

    def sub(self, a: int, b: int) -> int:
        return (a ^ b) & (self.order - 1)

    def mul(self, a: int, b: int) -> int:
        a &= self.order - 1
        b &= self.order - 1
        if a == 0 or b == 0:
            return 0
        return self.exp_table[self.log_table[a] + self.log_table[b]]

    def mul_polynomial_steps(self, a: int, b: int) -> dict:
        """Return schoolbook polynomial multiplication mod primitive polynomial."""
        raw = 0
        partial_products = []
        for i in range(self.m):
            if (b >> i) & 1:
                term = a << i
                raw ^= term
                partial_products.append({
                    "shift": i,
                    "value": term,
                    "poly": int_to_poly_str(term, "α"),
                })
        reduced = raw
        reductions = []
        for bit in range(2 * self.m - 2, self.m - 1, -1):
            if (reduced >> bit) & 1:
                shifted_prim = self.prim << (bit - self.m)
                reduced ^= shifted_prim
                reductions.append({
                    "eliminatedPower": bit,
                    "xorWithPoly": int_to_poly_str(shifted_prim, "α"),
                    "result": reduced,
                    "resultPoly": int_to_poly_str(reduced, "α"),
                })
        return {
            "a": a,
            "b": b,
            "aPoly": int_to_poly_str(a, "α"),
            "bPoly": int_to_poly_str(b, "α"),
            "partialProducts": partial_products,
            "unreducedProduct": raw,
            "unreducedPoly": int_to_poly_str(raw, "α"),
            "reductionSteps": reductions,
            "product": reduced,
            "productPoly": int_to_poly_str(reduced, "α"),
        }

    def inv(self, a: int) -> int:
        a &= self.order - 1
        if a == 0:
            raise ZeroDivisionError("0 has no multiplicative inverse in a finite field")
        if a == 1:
            return 1
        return self.exp_table[(self.order - 1) - self.log_table[a]]

    def div(self, a: int, b: int) -> int:
        if (b & (self.order - 1)) == 0:
            raise ZeroDivisionError("Division by zero in GF(2^m)")
        if (a & (self.order - 1)) == 0:
            return 0
        return self.exp_table[(self.log_table[a] - self.log_table[b]) % (self.order - 1)]

    def pow(self, a: int, power: int) -> int:
        a &= self.order - 1
        if power == 0:
            return 1
        if a == 0:
            return 0
        return self.exp_table[(self.log_table[a] * power) % (self.order - 1)]

    def verify_axioms(self) -> List[dict]:
        """Exhaustively verify all finite field axioms for m <= 4."""
        q = self.order
        elems = list(range(q))
        nz = list(range(1, q))
        checks: List[dict] = []

        # 1. Closure
        add_closed = all(0 <= self.add(a, b) < q for a in elems for b in elems)
        mul_closed = all(0 <= self.mul(a, b) < q for a in elems for b in elems)
        checks.append({
            "axiom": "Closure (+, ·)",
            "statement": "∀ a, b ∈ F, a + b ∈ F and a · b ∈ F",
            "verified": add_closed and mul_closed,
            "casesChecked": 2 * q * q,
        })

        # 2. Commutativity
        add_comm = all(self.add(a, b) == self.add(b, a) for a in elems for b in elems)
        mul_comm = all(self.mul(a, b) == self.mul(b, a) for a in elems for b in elems)
        checks.append({
            "axiom": "Commutativity (+, ·)",
            "statement": "∀ a, b ∈ F, a + b = b + a and a · b = b · a",
            "verified": add_comm and mul_comm,
            "casesChecked": 2 * q * q,
        })

        # 3. Identities
        add_id = all(self.add(a, 0) == a for a in elems)
        mul_id = all(self.mul(a, 1) == a for a in elems)
        checks.append({
            "axiom": "Identity Elements (0, 1)",
            "statement": "∀ a ∈ F, a + 0 = a and a · 1 = a",
            "verified": add_id and mul_id,
            "casesChecked": 2 * q,
        })

        # 4. Inverses
        add_inv = all(self.add(a, a) == 0 for a in elems)
        mul_inv = all(self.mul(a, self.inv(a)) == 1 for a in nz)
        checks.append({
            "axiom": "Inverses (−a, a⁻¹)",
            "statement": "∀ a ∈ F, a + a = 0 (char 2); ∀ a ≠ 0, a · a⁻¹ = 1",
            "verified": add_inv and mul_inv,
            "casesChecked": q + len(nz),
        })

        # 5. Associativity (exhaustive for q <= 16)
        add_assoc = all(
            self.add(self.add(a, b), c) == self.add(a, self.add(b, c))
            for a in elems for b in elems for c in elems
        )
        mul_assoc = all(
            self.mul(self.mul(a, b), c) == self.mul(a, self.mul(b, c))
            for a in elems for b in elems for c in elems
        )
        checks.append({
            "axiom": "Associativity (+, ·)",
            "statement": "∀ a, b, c ∈ F, (a★b)★c = a★(b★c)",
            "verified": add_assoc and mul_assoc,
            "casesChecked": 2 * (q ** 3),
        })

        # 6. Distributivity
        dist = all(
            self.mul(a, self.add(b, c)) == self.add(self.mul(a, b), self.mul(a, c))
            for a in elems for b in elems for c in elems
        )
        checks.append({
            "axiom": "Distributivity",
            "statement": "∀ a, b, c ∈ F, a · (b + c) = (a · b) + (a · c)",
            "verified": dist,
            "casesChecked": q ** 3,
        })

        # 7. Cyclic multiplicative group F*
        gen_powers = {self.pow(2, k) for k in range(q - 1)}
        cyclic_ok = len(gen_powers) == q - 1 and 0 not in gen_powers
        checks.append({
            "axiom": "Cyclic Group (F*, ·)",
            "statement": f"⟨α⟩ = F* of order q − 1 = {q - 1}",
            "verified": cyclic_ok,
            "casesChecked": q - 1,
        })

        return checks

    def explore(self) -> dict:
        if self.m > 4:
            raise ValueError("Full Cayley table exploration is supported for m ∈ {2, 3, 4}")
        q = self.order
        elements = [
            {
                "value": i,
                "binary": format(i, f"0{self.m}b"),
                "poly": int_to_poly_str(i, "α"),
                "log": None if i == 0 else self.log_table[i],
                "expLabel": "0" if i == 0 else f"α^{self.log_table[i]}",
                "inverse": None if i == 0 else self.inv(i),
                "inversePoly": None if i == 0 else int_to_poly_str(self.inv(i), "α"),
            }
            for i in range(q)
        ]
        add_table = [[self.add(r, c) for c in range(q)] for r in range(q)]
        mul_table = [[self.mul(r, c) for c in range(q)] for r in range(q)]
        powers = [
            {
                "exp": k,
                "value": self.exp_table[k],
                "binary": format(self.exp_table[k], f"0{self.m}b"),
                "poly": int_to_poly_str(self.exp_table[k], "α"),
            }
            for k in range(q - 1)
        ]
        return {
            "m": self.m,
            "order": q,
            "primitivePolyInt": self.prim,
            "primitivePolyHex": hex(self.prim),
            "primitivePolyStr": int_to_poly_str(self.prim, "x"),
            "characteristic": 2,
            "multiplicativeOrder": q - 1,
            "elements": elements,
            "addTable": add_table,
            "mulTable": mul_table,
            "generatorPowers": powers,
            "axioms": self.verify_axioms(),
        }


# Cached standard instances
GF256 = GaloisField2m(8)
