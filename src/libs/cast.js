const numToBits = (n, b) => {
    return (n > 2**b-1) ? 2**b-1 : n
}

const CastSJPP = class {
    constructor (settings = {}) {
        this.settings = settings
        this.functions = {
            "str": (v) => {
                return { type: "str", value: v.toString() }
            },
            "num": (v) => {
                return { type: "num", value: Number(v) }
            },
            "bool": (v) => {
                return { type: "bool", value: Boolean(v) }
            },
            "base64": (v) => {
                return { type: "base64", value: v.toString("base64") }
            },
            "num4": (v) => {
                return { type: "num", value: numToBits(Number(v), 4) }
            },
            "num8": (v) => {
                return { type: "num", value: numToBits(Number(v), 8) }
            },
            "num16": (v) => {
                return { type: "num", value: numToBits(Number(v), 16) }
            },
            "num24": (v) => {
                return { type: "num", value: numToBits(Number(v), 24) }
            },
            "num32": (v) => {
                return { type: "num", value: numToBits(Number(v), 32) }
            },
            "num40": (v) => {
                return { type: "num", value: numToBits(Number(v), 40) }
            },
            "num48": (v) => {
                return { type: "num", value: numToBits(Number(v), 48) }
            },
            "num56": (v) => {
                return { type: "num", value: numToBits(Number(v), 56) }
            },
            "num64": (v) => {
                return { type: "num", value: numToBits(Number(v), 64) }
            }
        }
    }
}

export default CastSJPP