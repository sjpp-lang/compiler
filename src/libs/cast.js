const clampBits = (n, b) => {
    const max = 2 ** b - 1
    const num = Number(n)
    if (Number.isNaN(num)) return 0
    if (num > max) return max
    if (num < 0) return 0
    return num
}

const CastSJPP = class {
    constructor (settings = {}) {
        this.settings = settings
        this.functions = {
            "str": (v) => {
                return { type: "str", value: String(v) }
            },
            "num": (v) => {
                return { type: "int", value: Number(v) }
            },
            "int": (v) => {
                return { type: "int", value: Number(v) }
            },
            "bool": (v) => {
                return { type: "bool", value: Boolean(v) }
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
                return { type: "base64", value: encoded }
            },
            "int4": (v) => {
                return { type: "int4", value: clampBits(v, 4) }
            },
            "int8": (v) => {
                return { type: "int8", value: clampBits(v, 8) }
            },
            "int16": (v) => {
                return { type: "int16", value: clampBits(v, 16) }
            },
            "int24": (v) => {
                return { type: "int24", value: clampBits(v, 24) }
            },
            "int32": (v) => {
                return { type: "int32", value: clampBits(v, 32) }
            },
            "int40": (v) => {
                return { type: "int40", value: clampBits(v, 40) }
            },
            "int48": (v) => {
                return { type: "int48", value: clampBits(v, 48) }
            },
            "int56": (v) => {
                return { type: "int56", value: clampBits(v, 56) }
            },
            "int64": (v) => {
                return { type: "int64", value: clampBits(v, 64) }
            }
        }
    }
}

export default CastSJPP