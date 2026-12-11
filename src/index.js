import { sysLib } from "./libs.js"

const typeMap = {
    "universal": null,
    "const": null,
    "int": "int",
    "int4": "int4",
    "int8": "int8",
    "int16": "int16",
    "int24": "int24",
    "int32": "int32",
    "int40": "int40",
    "int48": "int48",
    "int56": "int56",
    "int64": "int64",
    "char": "str8",
    "str": "str",
    "str8": "str8",
    "str16": "str16",
    "str24": "str24",
    "str32": "str32",
    "str40": "str40",
    "str48": "str48",
    "str56": "str56",
    "str64": "str64",
    "bool": "bool",
    "list": "list",
    "object": "object",
    "file": "file",
    "image": "image",
    "sound": "sound",
    "base64": "base64",
    "array": "list"
}

class compiler {
    constructor (settings = {}) {
        this.settings = settings
        this.libInstances = {}
    }

    compileValue (valueToken) {
        if (valueToken.type === "STRING" || valueToken.type === "CHAR") {
            return JSON.stringify(valueToken.value)
        }
        if (valueToken.type === "TRUE") {
            return "true"
        }
        if (valueToken.type === "FALSE") {
            return "false"
        }
        if (valueToken.type === "VARIABLE") {
            return `variables[${JSON.stringify(valueToken.value)}]?.value`
        }
        if (valueToken.type === "FUNC_CALL") {
            const args = valueToken.args.map(a => this.compileValue(a)).join(", ")
            return `__unwrap(functions[${JSON.stringify(valueToken.name)}](${args}))` /* CHANGE */
        }
        if (valueToken.type === "MATH") {
            const l = this.compileValue(valueToken.left)
            const r = this.compileValue(valueToken.right)
            const op = valueToken.op === "!=" ? "!==" : valueToken.op
            return `(${l} ${op} ${r})`
        }
        if (valueToken.type === "NOT") {
            return `(!${this.compileValue(valueToken.value)})`
        }
        if (valueToken.type === "UNARY_MINUS") {
            return `(-${this.compileValue(valueToken.value)})`
        }
        return valueToken.value
    }

    compileStatement (node) {
        if (node.type === "var-create") {
            const type = typeMap[node.prefix]
            if (type === undefined) {
                throw new Error(`CompilerError: unknown type "${node.prefix}"`)
            }
            const value = this.compileValue(node.value)
            const constat = node.prefix === "const" ? "true" : "false"
            const typeCode = type === null ? "null" : `"${type}"`
            return `(() => { /* CHANGE */ const __v = ${value}; const __t = __typeOf(__v) ?? ${typeCode}; variables[${JSON.stringify(node.name)}] = { type: __t, value: __unwrap(__v), createdAt: new Date(Date.now()), constat: ${constat} }; })();\n`
        }

        if (node.type === "assign") {
            const name = JSON.stringify(node.name)
            const value = this.compileValue(node.value)
            return (
                `if (variables[${name}] === undefined) throw new Error("NameError: variable ${node.name} is not defined");\n` +
                `if (variables[${name}].constat === true) throw new Error("ConstError: cannot assign to constant ${node.name}");\n` +
                `(() => { /* CHANGE */ const __v = ${value}; const __t = __typeOf(__v) ?? variables[${name}].type; variables[${name}] = { type: __t, value: __unwrap(__v), createdAt: new Date(Date.now()), constat: variables[${name}].constat }; })();\n`
            )
        }

        if (node.type === "incdec") {
            const name = JSON.stringify(node.name)
            const delta = node.op === "++" ? "+ 1" : "- 1"
            return (
                `if (variables[${name}] === undefined) throw new Error("NameError: variable ${node.name} is not defined");\n` +
                `if (variables[${name}].constat === true) throw new Error("ConstError: cannot assign to constant ${node.name}");\n` +
                `variables[${name}] = { type: variables[${name}].type, value: variables[${name}].value ${delta}, createdAt: new Date(Date.now()), constat: variables[${name}].constat };\n`
            )
        }

        if (node.type === "event-create") {
            const eventName = JSON.stringify(node.name)
            const body = node.body
                .map(stmt => this.compileStatement(stmt))
                .join("")
            return (
                `events[${eventName}] = events[${eventName}] || [];\n` +
                `events[${eventName}].push(() => {\n${body}});\n`
            )
        }

        if (node.type === "send") {
            const eventName = JSON.stringify(node.name)
            return (
                `if (events[${eventName}] === undefined || events[${eventName}].length === 0) throw new Error("EventError: no handlers for event ${node.name}");\n` +
                `events[${eventName}].forEach(h => h());\n`
            )
        }

        if (node.type === "func-call") {
            const call = this.compileValue({ type: "FUNC_CALL", name: node.name, args: node.args })
            return `${call};\n`
        }

        if (node.type === "return") {
            if (node.value === null) {
                return `return;\n`
            }
            return `return ${this.compileValue(node.value)};\n`
        }

        if (node.type === "if") {
            const cond = this.compileValue(node.cond)
            const thenCode = node.then.map(stmt => this.compileStatement(stmt)).join("")
            let code = `if (${cond}) {\n${thenCode}}\n`
            if (node.else !== null) {
                const elseCode = node.else.map(stmt => this.compileStatement(stmt)).join("")
                code += `else {\n${elseCode}}\n`
            }
            return code
        }

        if (node.type === "for") {
            const initCode = node.init.map(stmt => this.compileStatement(stmt)).join("")
            const actionCode = node.action.map(stmt => this.compileStatement(stmt)).join("")
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            const condLine = node.cond === null ? "" : `if (!(${this.compileValue(node.cond)})) break;\n`
            return `${initCode}for (;;) {\n${condLine}${bodyCode}${actionCode}}\n`
        }

        if (node.type === "while") {
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            const condExpr = node.cond === null ? "true" : `(${this.compileValue(node.cond)})`
            return `while (${condExpr}) {\n${bodyCode}}\n`
        }

        if (node.type === "break") {
            return `break;\n`
        }

        if (node.type === "continue") {
            return `continue;\n`
        }

        if (node.type === "func-create") {
            const paramsCode = node.params
                .map((p, idx) => `variables[${JSON.stringify(p)}] = { type: __typeOf(args[${idx}]) ?? null, value: __unwrap(args[${idx}]), createdAt: new Date(Date.now()), constat: false };`) /* CHANGE */
                .join("\n")
            const body = node.body
                .map(stmt => this.compileStatement(stmt))
                .join("")
            return `functions[${JSON.stringify(node.name)}] = (...args) => {\n${paramsCode ? paramsCode + "\n" : ""}${body}};\n`
        }

        if (node.type === "import") {
            const raw = sysLib[node.module]
            if (raw === undefined) {
                throw new Error(`CompilerError: unknown module "${node.module}"`)
            }
            const isClass = typeof raw === "function"
            if (isClass && this.libInstances[node.module] === undefined) {
                this.libInstances[node.module] = new raw(this.settings)
            }
            const mod = isClass ? this.libInstances[node.module] : raw
            const fns = mod.functions !== undefined ? mod.functions : mod
            const fullName = node.as + "_"
            return Object.keys(fns)
                .map(fn => {
                    const path = isClass
                        ? `__libs[${JSON.stringify(node.module)}].functions[${JSON.stringify(fn)}]`
                        : `__libs[${JSON.stringify(node.module)}][${JSON.stringify(fn)}]`
                    return `functions[${JSON.stringify(fullName + fn)}] = ${path};\n`
                })
                .join("")
        }

        throw new Error(`CompilerError: unknown node type: ${node.type}`)
    }

    compile (parsed) {
        const settings = {
            ...this.settings
        }
        let result = `
/* Compiled with SJP++ Compiler
SJP++ is new programming language. */
const __isWrapped = (v) => v !== null && typeof v === "object" && Object.keys(v).length === 2 && "type" in v && "value" in v; /* CHANGE */
const __unwrap = (v) => __isWrapped(v) ? v.value : v; /* CHANGE */
const __typeOf = (v) => __isWrapped(v) ? v.type : null; /* CHANGE */
let variables = {}; /* Example: { "abc": { type: "int", value: "hello", createdAt: Date.utc(2026,11,11,13,24), constat: false } } */
let functions = {};
let events = {};
const __rawLibs = globalThis.__sjppLibs || {};
const __libs = {};
for (const name in __rawLibs) {
    const mod = __rawLibs[name]
    __libs[name] = typeof mod === "function" ? new mod(${JSON.stringify(settings)}) : mod
}
        `
        for (let i = 0; i < parsed.length; i++) {
            result += this.compileStatement(parsed[i])
        }
        return result
    }

    exec (parsed) {
        const compiled = this.compile(parsed)
        globalThis.__sjppLibs = sysLib
        new Function(compiled)()
    }
}

export default compiler