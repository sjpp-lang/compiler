const clampBits = (n, b) => {
    const max = 2 ** b - 1
    const num = Math.trunc(Number(n))
    if (Number.isNaN(num)) return 0
    if (num > max) return max
    if (num < 0) return 0
    return num
}

const CastSJPP = class {
    constructor (settings = {}) {
        this.settings = settings
        this.functions = {
            "str": (v) => String(v),
            "num": (v) => Number(v),
            "int": (v) => Math.trunc(Number(v)),
            "bool": (v) => Boolean(v),
            "base64": (v) => {
                const s = String(v)
                if (typeof Buffer !== "undefined") return Buffer.from(s).toString("base64")
                if (typeof btoa !== "undefined") return btoa(unescape(encodeURIComponent(s)))
                throw new Error("CastError: base64 is not supported in this environment")
            },
            "int4": (v) => clampBits(v, 4),
            "int8": (v) => clampBits(v, 8),
            "int16": (v) => clampBits(v, 16),
            "int24": (v) => clampBits(v, 24),
            "int32": (v) => clampBits(v, 32),
            "int40": (v) => clampBits(v, 40),
            "int48": (v) => clampBits(v, 48),
            "int56": (v) => clampBits(v, 56),
            "int64": (v) => clampBits(v, 64)
        }
    }
}

export default CastSJPP