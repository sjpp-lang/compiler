import { systemLib } from "./libs.js"

class compiler {
    constructor (settings) {
        this.settings = settings
    }

    compile (parsed) {
        const settings = {
            ...this.settings
        }
        let result = `
/* Compiled with SJP++ Compiler
SJP++ is new programming language. */
let variables = {}; /* Example: { "abc": { type: "int", value: "hello", createdAt: Date.utc(2026,11,11,13,24), constat: false } } */
        `
        for(let i = 0; i < parsed.length; i++) {
            const token = parsed[i]
            if (token.type === "var-create") {
                switch (token.prefix) {
                    case "universal":
                        result += `variables["${token.name}"] = { type: null, value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }` // type = null значит не зависит от конкретного типа
                        break
                    case "const":
                        result += `variables["${token.name}"] = { type: null, value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: true }`
                        break
                    case "int4":
                        result += `variables["${token.name}"] = { type: "int4", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "int8":
                        result += `variables["${token.name}"] = { type: "int8", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "int16":
                        result += `variables["${token.name}"] = { type: "int16", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "int24":
                        result += `variables["${token.name}"] = { type: "int24", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "int32":
                        result += `variables["${token.name}"] = { type: "int32", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "int40":
                        result += `variables["${token.name}"] = { type: "int40", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "int48":
                        result += `variables["${token.name}"] = { type: "int48", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "int56":
                        result += `variables["${token.name}"] = { type: "int56", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "int64":
                        result += `variables["${token.name}"] = { type: "int64", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "char":
                        result += `variables["${token.name}"] = { type: "str8", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str":
                        result += `variables["${token.name}"] = { type: "str", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str8":
                        result += `variables["${token.name}"] = { type: "str8", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str16":
                        result += `variables["${token.name}"] = { type: "str16", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str24":
                        result += `variables["${token.name}"] = { type: "str24", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str32":
                        result += `variables["${token.name}"] = { type: "str32", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str40":
                        result += `variables["${token.name}"] = { type: "str40", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str48":
                        result += `variables["${token.name}"] = { type: "str48", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str56":
                        result += `variables["${token.name}"] = { type: "str56", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "str64":
                        result += `variables["${token.name}"] = { type: "str64", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "bool":
                        result += `variables["${token.name}"] = { type: "bool", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "list":
                        result += `variables["${token.name}"] = { type: "list", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "object":
                        result += `variables["${token.name}"] = { type: "object", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "file":
                        result += `variables["${token.name}"] = { type: "file", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "image":
                        result += `variables["${token.name}"] = { type: "image", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "sound":
                        result += `variables["${token.name}"] = { type: "sound", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "base64":
                        result += `variables["${token.name}"] = { type: "base64", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                    case "array":
                        result += `variables["${token.name}"] = { type: "list", value: ${token.value.value}, createdAt: new Date(${Date.now()}), constat: false }`
                        break
                }
            } else if (token.type === "import") {
                // чуть позже будет добавлено
            } else if (token.type === "func-create") {
                // чуть позже будет добавлено
            }
        }
    }
}

export default compiler
