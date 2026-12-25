const clampBits = (n, b) => {
    const num = Number(n)
    if (Number.isNaN(num)) {
        throw new Error(`CastError: cannot cast to int${b}: ${n}`)
    }
    const size = 2 ** b
    return ((num % size) + size) % size
}

const wrap = (type, value) => {
    return { __sjpp: true, type: type, value: value, defType: null, createdAt: new Date(), constat: null }
}

const wrapRaw = (i) => {
    if (Array.isArray(i)) return wrap("list", i.map(wrapRaw))
    if (i !== null && typeof i === "object") return wrap("object", i)
    if (typeof i === "number") return wrap(Number.isInteger(i) ? "int" : "num", i)
    if (typeof i === "boolean") return wrap("bool", i)
    return wrap("str", String(i ?? null))
}

const CastSJPP = class {
    constructor (settings = {}) {
        this.settings = settings
        this.functions = {
            "str": (v) => {
                return wrap("str", String(v))
            },
            "int": (v) => {
                const n = Number(v)
                if (Number.isNaN(n)) throw new Error(`CastError: cannot cast to int: ${v}`)
                return wrap("int", Math.trunc(n))
            },
            "num": (v) => {
                const n = Number(v)
                if (Number.isNaN(n)) throw new Error(`CastError: cannot cast to num: ${v}`)
                return wrap("num", n)
            },
            "bool": (v) => {
                return wrap("bool", Boolean(v))
            },
            "base64": (v) => {
                const s = String(v)
                let encoded
                if (typeof Buffer !== "undefined") {
                    encoded = Buffer.from(s).toString("base64")
                } else if (typeof btoa !== "undefined") {
                    encoded = btoa(unescape(encodeURIComponent(s)))
                } else {
                    throw new Error("CastError: base64 is not supported in this environment")
                }
                return wrap("base64", encoded)
            },
            "char": (v) => {
                const s = String(v)
                return wrap("str8", [...s][0] ?? "")
            },
            "str8": (v) => {
                const s = String(v)
                return wrap("str8", [...s][0] ?? "")
            },
            "str16": (v) => wrap("str16", [...String(v)].slice(0, 2).join("")),
            "str24": (v) => wrap("str24", [...String(v)].slice(0, 3).join("")),
            "str32": (v) => wrap("str32", [...String(v)].slice(0, 4).join("")),
            "str40": (v) => wrap("str40", [...String(v)].slice(0, 5).join("")),
            "str48": (v) => wrap("str48", [...String(v)].slice(0, 6).join("")),
            "str56": (v) => wrap("str56", [...String(v)].slice(0, 7).join("")),
            "str64": (v) => wrap("str64", [...String(v)].slice(0, 8).join("")),
            "int4": (v) => wrap("int4", Math.trunc(clampBits(v, 4))),
            "int8": (v) => wrap("int8", Math.trunc(clampBits(v, 8))),
            "int16": (v) => wrap("int16", Math.trunc(clampBits(v, 16))),
            "int24": (v) => wrap("int24", Math.trunc(clampBits(v, 24))),
            "int32": (v) => wrap("int32", Math.trunc(clampBits(v, 32))),
            "int40": (v) => wrap("int40", Math.trunc(clampBits(v, 40))),
            "int48": (v) => wrap("int48", Math.trunc(clampBits(v, 48))),
            "int56": (v) => wrap("int56", Math.trunc(clampBits(v, 56))),
            "int64": (v) => wrap("int64", Math.trunc(clampBits(v, 64))),
            "num4": (v) => wrap("num4", clampBits(v, 4)),
            "num8": (v) => wrap("num8", clampBits(v, 8)),
            "num16": (v) => wrap("num16", clampBits(v, 16)),
            "num24": (v) => wrap("num24", clampBits(v, 24)),
            "num32": (v) => wrap("num32", clampBits(v, 32)),
            "num40": (v) => wrap("num40", clampBits(v, 40)),
            "num48": (v) => wrap("num48", clampBits(v, 48)),
            "num56": (v) => wrap("num56", clampBits(v, 56)),
            "num64": (v) => wrap("num64", clampBits(v, 64)),
            "list": (v) => {
                if (v !== null && typeof v === "object" && v.__sjpp === true && Array.isArray(v.value)) return v
                const items = Array.isArray(v) ? v : [v]
                return wrap("list", items.map(wrapRaw))
            }
        }
    }
}

export default CastSJPP