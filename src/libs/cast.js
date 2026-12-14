const clampBits = (n, b) => {
    const num = Number(n)
    if (Number.isNaN(num)) return 0
    const size = 2 ** b
    return ((num % size) + size) % size
}

const wrap = (type, value) => {
    return { __sjpp: true, type: type, value: value }
}

const CastSJPP = class {
    constructor (settings = {}) {
        this.settings = settings
        this.functions = {
            "str": (v) => {
                return wrap("str", String(v))
            },
            "int": (v) => {
                return wrap("int", Number(v))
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
            "int4": (v) => {
                return wrap("int4", clampBits(v, 4))
            },
            "int8": (v) => {
                return wrap("int8", clampBits(v, 8))
            },
            "int16": (v) => {
                return wrap("int16", clampBits(v, 16))
            },
            "int24": (v) => {
                return wrap("int24", clampBits(v, 24))
            },
            "int32": (v) => {
                return wrap("int32", clampBits(v, 32))
            },
            "int40": (v) => {
                return wrap("int40", clampBits(v, 40))
            },
            "int48": (v) => {
                return wrap("int48", clampBits(v, 48))
            },
            "int56": (v) => {
                return wrap("int56", clampBits(v, 56))
            },
            "int64": (v) => {
                return wrap("int64", clampBits(v, 64))
            }
        }
    }
}

export default CastSJPP