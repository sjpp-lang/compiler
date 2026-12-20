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
    "num4": "num4",
    "num8": "num8",
    "num16": "num16",
    "num24": "num24",
    "num32": "num32",
    "num40": "num40",
    "num48": "num48",
    "num56": "num56",
    "num64": "num64",
    "num": "num",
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
        this.scopeDepth = 0
        this.loopDepth = 0
    }

    get scope () {
        return this.scopeDepth === 0 ? "variables" : `__sjppScope${this.scopeDepth}`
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
            const name = JSON.stringify(valueToken.value)
            return `(${this.scope}[${name}] !== undefined ? ${this.scope}[${name}].value : throwNameError(${name}))`
        }
        if (valueToken.type === "THIS") {
            return "this"
        }
        if (valueToken.type === "NEW") {
            const args = valueToken.args
                .map(a => `__unwrap(${this.compileValue(a)})`)
                .join(", ")
            return `new classes["${valueToken.name}"](${args})`
        }
        if (valueToken.type === "PRE_INC" || valueToken.type === "PRE_DEC") {
            const name = JSON.stringify(valueToken.name)
            const delta = valueToken.type === "PRE_INC" ? "+ 1" : "- 1"
            return (
                `(() => { ` +
                `const __owner = __varOwner(${this.scope}, ${name}); ` +
                `if (__owner === undefined) throw new Error("NameError: variable ${valueToken.name} is not defined"); ` +
                `if (__owner.constat === true) throw new Error("ConstError: cannot assign to constant ${valueToken.name}"); ` +
                `__owner.value = __applyType(__owner.value ${delta}, __owner.type); ` +
                `return __unwrap(__owner.value); ` +
                `})()`
            )
        }
        if (valueToken.type === "FUNC_CALL") {
            if (valueToken.name === "typeof") {
                const args = valueToken.args
                    .map(a => this.compileValue(a))
                    .join(", ")
                return `functions["typeof"](${args})`
            }
            const args = valueToken.args
                .map(a => `__unwrap(${this.compileValue(a)})`)
                .join(", ")
            return `functions[${JSON.stringify(valueToken.name)}](${args})`
        }
        if (valueToken.type === "CALL") {
            const callee = this.compileValue(valueToken.callee)
            const args = valueToken.args
                .map(a => `__unwrap(${this.compileValue(a)})`)
                .join(", ")
            return `__call(__unwrap(${callee}), [${args}])`
        }
        if (valueToken.type === "PROP_CALL") {
            const target = this.compileValue(valueToken.target)
            const args = valueToken.args
                .map(a => `__unwrap(${this.compileValue(a)})`)
                .join(", ")
            return `__method(__unwrap(${target}), ${JSON.stringify(valueToken.method)}, [${args}])`
        }
        if (valueToken.type === "MATH") {
            const l = this.compileValue(valueToken.left)
            const r = this.compileValue(valueToken.right)
            return `__arith(${JSON.stringify(valueToken.op)}, ${l}, ${r})`
        }
        if (valueToken.type === "NOT") {
            return `(!__unwrap(${this.compileValue(valueToken.value)}))`
        }
        if (valueToken.type === "UNARY_MINUS") {
            return `(-__unwrap(${this.compileValue(valueToken.value)}))`
        }
        if (valueToken.type === "LIST") {
            const items = valueToken.items
                .map(i => this.compileValue(i))
                .join(", ")
            return `__mkList([${items}])`
        }
        if (valueToken.type === "OBJECT") {
            const props = valueToken.props
                .map(p => {
                    const compiled = this.compileValue(p.value)
                    let staticType = null
                    if (p.value.type === "TRUE" || p.value.type === "FALSE") staticType = "bool"
                    else if (p.value.type === "STRING") staticType = "str"
                    else if (p.value.type === "CHAR") staticType = "str8"
                    else if (p.value.type === "NUMBER") staticType = "int"
                    return `${JSON.stringify(p.key)}: __typed(${compiled}, ${JSON.stringify(staticType)})`
                })
                .join(", ")
            return `__mkObject({ ${props} })`
        }
        if (valueToken.type === "INDEX") {
            return `__idx(__unwrap(${this.compileValue(valueToken.target)}), __unwrap(${this.compileValue(valueToken.index)}))`
        }
        if (valueToken.type === "PROP") {
            if (valueToken.private === true && valueToken.target.type === "THIS") {
                return `this.#${valueToken.key}`
            }
            return `__prop(__unwrap(${this.compileValue(valueToken.target)}), ${JSON.stringify(valueToken.key)})`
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
            const typeExpr = type !== null ? JSON.stringify(type) : "__typeOf(__v)"
            const name = JSON.stringify(node.name)
            const holder = `${this.scope}[${name}]`
            return `(() => { const __v = ${value}; const __wt = __typeOf(__v); const __t = ${typeExpr}; const __val = __applyType(__unwrap(__v), __t); ${holder} = { __sjpp: true, type: __t, defType: __t, value: __val, createdAt: new Date(Date.now()), constat: ${constat} }; })();\n`
        }

        if (node.type === "assign") {
            const name = JSON.stringify(node.name)
            const value = this.compileValue(node.value)
            return (
                `(() => { const __owner = __varOwner(${this.scope}, ${name}); ` +
                `if (__owner === undefined) throw new Error("NameError: variable ${node.name} is not defined"); ` +
                `if (__owner.constat === true) throw new Error("ConstError: cannot assign to constant ${node.name}"); ` +
                `const __v = ${value}; const __wt = __typeOf(__v); const __t = __owner.defType ?? __wt; const __val = __applyType(__unwrap(__v), __t); ` +
                `__owner.value = __val; })();\n`
            )
        }

        if (node.type === "incdec") {
            const name = JSON.stringify(node.name)
            const delta = node.op === "++" ? "+ 1" : "- 1"
            return (
                `(() => { const __owner = __varOwner(${this.scope}, ${name}); ` +
                `if (__owner === undefined) throw new Error("NameError: variable ${node.name} is not defined"); ` +
                `if (__owner.constat === true) throw new Error("ConstError: cannot assign to constant ${node.name}"); ` +
                `__owner.value = __applyType(__owner.value ${delta}, __owner.type); })();\n`
            )
        }

        if (node.type === "index-assign") {
            const listExpr = this.compileValue(node.target.target)
            const idxExpr = this.compileValue(node.target.index)
            const valExpr = this.compileValue(node.value)
            return `__idxSet(__unwrap(${listExpr}), __unwrap(${idxExpr}), __unwrap(${valExpr}));\n`
        }

        if (node.type === "prop-assign") {
            if (node.target.private === true && node.target.target.type === "THIS") {
                return `this.#${node.target.key} = __unwrap(${this.compileValue(node.value)});\n`
            }
            const objExpr = this.compileValue(node.target.target)
            const valExpr = this.compileValue(node.value)
            return `__propSet(__unwrap(${objExpr}), ${JSON.stringify(node.target.key)}, __unwrap(${valExpr}));\n`
        }

        if (node.type === "method-call") {
            const target = this.compileValue(node.target)
            const args = node.args
                .map(a => `__unwrap(${this.compileValue(a)})`)
                .join(", ")
            return `__method(__unwrap(${target}), ${JSON.stringify(node.method)}, [${args}]);\n`
        }

        if (node.type === "call-statement") {
            const callee = this.compileValue(node.callee)
            const args = node.args
                .map(a => `__unwrap(${this.compileValue(a)})`)
                .join(", ")
            return `__call(__unwrap(${callee}), [${args}]);\n`
        }

        if (node.type === "throw") {
            return `throw __unwrap(${this.compileValue(node.value)});\n`
        }

        if (node.type === "try-catch") {
            const bodyCode = node.body
                .map(stmt => this.compileStatement(stmt))
                .join("")
            const catchVar = JSON.stringify(node.catchVar)
            const catchBodyCode = node.catchBody
                .map(stmt => this.compileStatement(stmt))
                .join("")
            const holder = `${this.scope}[${catchVar}]`
            return (
                `try {\n${bodyCode}} catch (__e) {\n` +
                `${holder} = { __sjpp: true, type: __typeofValue(__e) ?? "Error", value: __e, createdAt: new Date(Date.now()), constat: false };\n` +
                `${catchBodyCode}}\n`
            )
        }

        if (node.type === "event-create") {
            const eventName = JSON.stringify(node.name)
            const parentScope = this.scope
            const saved = { scope: this.scopeDepth, loop: this.loopDepth }
            this.scopeDepth++
            this.loopDepth = 0
            const scopeName = `__sjppScope${this.scopeDepth}`
            const body = node.body
                .map(stmt => this.compileStatement(stmt))
                .join("")
            this.scopeDepth = saved.scope
            this.loopDepth = saved.loop
            return (
                `events[${eventName}] = events[${eventName}] || [];\n` +
                `events[${eventName}].push(() => {\n` +
                `const ${scopeName} = Object.create(${parentScope});\n` +
                `${body}});\n`
            )
        }

        if (node.type === "send") {
            const eventName = JSON.stringify(node.name)
            return (
                `if (events[${eventName}] === undefined || events[${eventName}].length === 0) throw new Error("EventError: no handlers for event ${node.name}");\n` +
                `events[${eventName}].forEach(h => h());\n`
            )
        }

        if (node.type === "class-create") {
            const declared = new Set(node.privateFields.map(f => f.name))
            const walkPrivate = (n) => {
                if (n === null || typeof n !== "object") return
                if (Array.isArray(n)) { n.forEach(walkPrivate); return }
                if (n.private === true && n.key !== undefined && !declared.has(n.key)) {
                    throw new Error(`PrivateError: private field "#${n.key}" is not declared in class ${node.name}`)
                }
                for (const key in n) walkPrivate(n[key])
            }
            for (const m of node.methods) for (const stmt of m.body) walkPrivate(stmt)
            const saved = { scope: this.scopeDepth, loop: this.loopDepth }
            const globalParent = this.scope
            this.scopeDepth++
            this.loopDepth = 0
            const scopeName = `__sjppScope${this.scopeDepth}`
            const makeParams = (params) => params
                .map((p, idx) => `${scopeName}[${JSON.stringify(p)}] = { __sjpp: true, type: __typeOf(args[${idx}]), defType: __typeOf(args[${idx}]), value: __applyType(__unwrap(args[${idx}]), __typeOf(args[${idx}])), createdAt: new Date(Date.now()), constat: false };`)
                .join("\n")
            const fieldsCode = node.privateFields
                .map(f => f.init !== null ? `#${f.name} = __unwrap(${this.compileValue(f.init)});` : `#${f.name};`)
                .join("\n")
            const ctor = node.methods.find(m => m.isCtor) || null
            const ctorParamsCode = ctor ? makeParams(ctor.params) : ""
            const ctorBodyCode = ctor ? ctor.body.map(stmt => this.compileStatement(stmt)).join("") : ""
            const methodsCode = node.methods
                .filter(m => !m.isCtor)
                .map(m => {
                    const paramsCode = makeParams(m.params)
                    const bodyCode = m.body.map(stmt => this.compileStatement(stmt)).join("")
                    return `${JSON.stringify(m.name)}(...args) {\nconst ${scopeName} = Object.create(${globalParent});\n${paramsCode ? paramsCode + "\n" : ""}${bodyCode}}\n`
                })
                .join("")
            this.scopeDepth = saved.scope
            this.loopDepth = saved.loop
            return (
                `classes[${JSON.stringify(node.name)}] = class {\n` +
                `constructor(...args) {\n` +
                `this.__className = ${JSON.stringify(node.name)};\n` +
                `const ${scopeName} = Object.create(${globalParent});\n` +
                `${fieldsCode ? fieldsCode + "\n" : ""}` +
                `${ctorParamsCode ? ctorParamsCode + "\n" : ""}${ctorBodyCode}}\n` +
                `${methodsCode}};\n`
            )
        }

        if (node.type === "new-call") {
            const args = node.args.map(a => `__unwrap(${this.compileValue(a)})`).join(", ")
            return `new classes["${node.name}"](${args});\n`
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
            let code = `if (__unwrap(${cond})) {\n${thenCode}}\n`
            if (node.else !== null) {
                const elseCode = node.else.map(stmt => this.compileStatement(stmt)).join("")
                code += `else {\n${elseCode}}\n`
            }
            return code
        }

        if (node.type === "for") {
            const initCode = node.init.map(stmt => this.compileStatement(stmt)).join("")
            const actionCode = node.action.map(stmt => this.compileStatement(stmt)).join("")
            this.loopDepth++
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            this.loopDepth--
            const condLine = node.cond === null ? "" : `if (!__unwrap(${this.compileValue(node.cond)})) break;\n`
            return `${initCode}for (;;) {\n${condLine}${bodyCode}${actionCode}}\n`
        }

        if (node.type === "while") {
            this.loopDepth++
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            this.loopDepth--
            const condExpr = node.cond === null ? "true" : `__unwrap(${this.compileValue(node.cond)})`
            return `while (${condExpr}) {\n${bodyCode}}\n`
        }

        if (node.type === "foreach") {
            const scopeName = `__sjppScope${this.scopeDepth + 1}`
            const parentScope = this.scope
            const itemsCode = this.compileValue(node.items)
            this.scopeDepth++
            this.loopDepth++
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            this.loopDepth--
            this.scopeDepth--
            return (
                `(() => { const __items = __unwrap(${itemsCode}); ` +
                `if (!Array.isArray(__items) && typeof __items !== "string") throw __err("TypeError", "foreach expects a list or str"); ` +
                `for (const __item of __items) { ` +
                `const ${scopeName} = Object.create(${parentScope}); ` +
                `${scopeName}[${JSON.stringify(node.name)}] = { __sjpp: true, type: __typeOf(__item), defType: __typeOf(__item), value: __applyType(__item, __typeOf(__item)), createdAt: new Date(Date.now()), constat: false }; ` +
                `${bodyCode}} })();\n`
            )
        }

        if (node.type === "break") {
            if (this.loopDepth === 0) {
                throw new Error(`CompilerError: break outside loop`)
            }
            return `break;\n`
        }

        if (node.type === "continue") {
            if (this.loopDepth === 0) {
                throw new Error(`CompilerError: continue outside loop`)
            }
            return `continue;\n`
        }

        if (node.type === "func-create") {
            const saved = { scope: this.scopeDepth, loop: this.loopDepth }
            const parentScope = this.scope
            this.scopeDepth++
            this.loopDepth = 0
            const scopeName = `__sjppScope${this.scopeDepth}`
            const paramsCode = node.params
                .map((p, idx) => `${scopeName}[${JSON.stringify(p)}] = { __sjpp: true, type: __typeOf(args[${idx}]), defType: __typeOf(args[${idx}]), value: __applyType(__unwrap(args[${idx}]), __typeOf(args[${idx}])), createdAt: new Date(Date.now()), constat: false };`)
                .join("\n")
            const body = node.body
                .map(stmt => this.compileStatement(stmt))
                .join("")
            this.scopeDepth = saved.scope
            this.loopDepth = saved.loop
            return `functions[${JSON.stringify(node.name)}] = (...args) => {\nconst ${scopeName} = Object.create(${parentScope});\n${paramsCode ? paramsCode + "\n" : ""}${body}};\n`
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
            let fns
            if (mod.functions !== undefined) {
                fns = mod.functions
            } else {
                fns = {}
                for (const key of Object.keys(mod)) {
                    if (key === "classes") continue
                    fns[key] = mod[key]
                }
            }
            const fullName = node.as + "_"
            let code = Object.keys(fns)
                .map(fn => {
                    const path = isClass
                        ? `__libs[${JSON.stringify(node.module)}].functions[${JSON.stringify(fn)}]`
                        : `__libs[${JSON.stringify(node.module)}][${JSON.stringify(fn)}]`
                    return `functions[${JSON.stringify(fullName + fn)}] = ${path};\n`
                })
                .join("")
            if (mod.classes !== undefined && mod.classes !== null && typeof mod.classes === "object") {
                const validName = /^[A-Za-z_][A-Za-z0-9_]*$/
                for (const className of Object.keys(mod.classes)) {
                    if (!validName.test(className)) {
                        throw new Error(`CompilerError: invalid class name "${className}" in module "${node.module}"`)
                    }
                    code += `classes[${JSON.stringify(fullName + className)}] = __libs[${JSON.stringify(node.module)}].classes[${JSON.stringify(className)}];\n`
                }
            }
            return code
        }

        if (node.type === "import-from") {
            const raw = sysLib[node.module]
            if (raw === undefined) {
                throw new Error(`CompilerError: unknown module "${node.module}"`)
            }
            const isClass = typeof raw === "function"
            if (isClass && this.libInstances[node.module] === undefined) {
                this.libInstances[node.module] = new raw(this.settings)
            }
            const mod = isClass ? this.libInstances[node.module] : raw
            const exportsMap = mod.exports
            if (exportsMap === undefined || exportsMap === null || typeof exportsMap !== "object") {
                throw new Error(`CompilerError: module "${node.module}" has no exports`)
            }
            const value = exportsMap[node.key]
            if (value === undefined) {
                throw new Error(`CompilerError: module "${node.module}" has no export "${node.key}"`)
            }
            const alias = JSON.stringify(node.as)
            const libPath = `__libs[${JSON.stringify(node.module)}].exports[${JSON.stringify(node.key)}]`
            if (typeof value === "function") {
                return `functions[${alias}] = ${libPath};\n`
            }
            return (
                `(() => { const __v = ${libPath}; ` +
                `variables[${alias}] = { __sjpp: true, type: __typeofValue(__v), defType: __typeofValue(__v), value: __unwrap(__v), createdAt: new Date(Date.now()), constat: false }; })();\n`
            )
        }

        throw new Error(`CompilerError: unknown node type: ${node.type}`)
    }

    compile (parsed) {
        const settings = {
            ...this.settings
        }
        this.scopeDepth = 0
        this.loopDepth = 0
        let result = `
/* Compiled with SJP++ Compiler
SJP++ is new programming language. */
const __INT_BITS = { int4: 4, int8: 8, int16: 16, int24: 24, int32: 32, int40: 40, int48: 48, int56: 56, int64: 64 };
const __NUM_BITS = { num4: 4, num8: 8, num16: 16, num24: 24, num32: 32, num40: 40, num48: 48, num56: 56, num64: 64 };
const __isWrapped = (v) => v !== null && typeof v === "object" && v.__sjpp === true;
const __unwrap = (v) => __isWrapped(v) ? v.value : v;
const __typeOf = (v) => __isWrapped(v) ? v.type : null;
const __typed = (v, t) => ({ __sjpp: true, type: t ?? __typeOf(v), value: __unwrap(v) });
const __mkList = (items) => ({ __sjpp: true, type: "list", value: items.map(v => __unwrap(v)) });
const __mkObject = (obj) => { const o = Object.create(null); for (const k in obj) o[k] = __unwrap(obj[k]); return { __sjpp: true, type: "object", value: o } };
const __err = (type, message) => { const e = new Error(message); e.type = type; return e; };
const throwNameError = (name) => { throw __err("NameError", "variable " + name + " is not defined"); };
const __varOwner = (scope, name) => {
    let s = scope;
    while (s !== undefined && s !== null) {
        if (s[name] !== undefined) return s[name];
        s = Object.getPrototypeOf(s);
    }
    return undefined;
};
const __call = (f, args) => {
    if (typeof f !== "function") throw __err("TypeError", "cannot call non-function value");
    return f(...args);
};
const __idx = (l, i) => {
    if (!Array.isArray(l) && typeof l !== "string") throw __err("TypeError", "cannot index non-list value");
    const n = Math.trunc(Number(i));
    if (Number.isNaN(n)) throw __err("IndexError", "index is not a number");
    if (n < 0 || n >= l.length) throw __err("IndexError", "index " + n + " out of bounds (length " + l.length + ")");
    return l[n];
};
const __idxSet = (l, i, v) => {
    if (!Array.isArray(l)) throw __err("TypeError", "cannot set index of non-list value");
    const n = Math.trunc(Number(i));
    if (Number.isNaN(n) || n < 0 || n >= l.length) throw __err("IndexError", "index " + n + " out of bounds (length " + l.length + ")");
    l[n] = v;
};
const __method = (target, name, args) => {
    if (typeof target === "object" && target !== null && typeof target[name] === "function") {
        return target[name](...args);
    }
    if (typeof target === "string") {
        if (name === "length") return target.length;
        if (name === "split") {
            if (args.length !== 1) throw __err("ArgumentError", "split expects 1 argument, got " + args.length);
            return target.split(args[0]);
        }
        if (name === "replace") {
            if (args.length !== 2) throw __err("ArgumentError", "replace expects 2 arguments, got " + args.length);
            const idx = target.indexOf(args[0]);
            if (idx === -1) return target;
            return target.slice(0, idx) + args[1] + target.slice(idx + args[0].length);
        }
        if (name === "replaceAll") {
            if (args.length !== 2) throw __err("ArgumentError", "replaceAll expects 2 arguments, got " + args.length);
            return target.split(args[0]).join(args[1]);
        }
        if (name === "upper") {
            return target.toUpperCase();
        }
        if (name === "lower") {
            return target.toLowerCase();
        }
        if (name === "contains") {
            if (args.length !== 1) throw __err("ArgumentError", "contains expects 1 argument, got " + args.length);
            return target.includes(args[0]);
        }
        throw __err("PropertyError", "no method \\"" + name + "\\" on str");
    }
    if (!Array.isArray(target)) throw __err("TypeError", "cannot call method \\"" + name + "\\" on non-list value");
    if (name === "push") {
        for (const a of args) target.push(a);
        return target.length;
    }
    if (name === "pop") {
        if (target.length === 0) throw __err("IndexError", "pop from empty list");
        return target.pop();
    }
    if (name === "get") {
        if (args.length !== 1) throw __err("ArgumentError", "get expects 1 argument, got " + args.length);
        return __idx(target, args[0]);
    }
    if (name === "set") {
        if (args.length !== 2) throw __err("ArgumentError", "set expects 2 arguments, got " + args.length);
        __idxSet(target, args[0], args[1]);
        return args[1];
    }
    if (name === "clear") {
        target.length = 0;
        return target;
    }
    if (name === "reverse") {
        target.reverse();
        return target;
    }
    if (name === "indexOf") {
        if (args.length !== 1) throw __err("ArgumentError", "indexOf expects 1 argument, got " + args.length);
        return target.indexOf(args[0]);
    }
    throw __err("PropertyError", "no method \\"" + name + "\\" on list");
};
const __prop = (o, k) => {
    if (typeof o === "string" || Array.isArray(o)) {
        if (k === "length") return o.length;
        throw __err("PropertyError", "no property \\"" + k + "\\" on " + (typeof o === "string" ? "str" : "list"));
    }
    if (o === null || typeof o !== "object") throw __err("TypeError", "cannot read property of non-object");
    if (!(k in o)) throw __err("PropertyError", "no property \\"" + k + "\\"");
    return o[k];
};
const __propSet = (o, k, v) => {
    if (o === null || typeof o !== "object" || Array.isArray(o) || typeof o === "string") throw __err("TypeError", "cannot set property of non-object");
    if (k === "__proto__") throw __err("PropertyError", "cannot set property \\"__proto__\\"");
    o[k] = v;
};
const __clampNum = (n, b) => {
    const num = Number(n);
    if (Number.isNaN(num)) return 0;
    const size = 2 ** b;
    return ((num % size) + size) % size;
};
const __applyType = (v, t) => {
    if (t === "int" && typeof v === "number") return Math.trunc(v);
    if (__INT_BITS[t] !== undefined) {
        const clamped = __clampNum(v, __INT_BITS[t]);
        return t.startsWith("int") ? Math.trunc(clamped) : clamped;
    }
    return v;
};
const __arith = (op, l, r) => {
    const lv = __unwrap(l);
    const rv = __unwrap(r);
    if (op === "==") return lv == rv;
    if (op === "===") return lv === rv;
    if (op === "!=") return lv != rv;
    if (op === "!==") return lv !== rv;
    if (op === "<") return lv < rv;
    if (op === ">") return lv > rv;
    if (op === "<=") return lv <= rv;
    if (op === ">=") return lv >= rv;
    if (op === "&&") return Boolean(lv) && Boolean(rv);
    if (op === "||") return Boolean(lv) || Boolean(rv);
    let res;
    if (op === "+") res = lv + rv;
    else if (op === "-") res = lv - rv;
    else if (op === "*") res = lv * rv;
    else if (op === "/") res = lv / rv;
    else if (op === "%") res = lv % rv;
    else if (op === "**") res = lv ** rv;
    else throw __err("CompilerError", "unknown operator " + op);
    const bits = Math.max(__INT_BITS[__typeOf(l)] || 0, __INT_BITS[__typeOf(r)] || 0);
    if (bits > 0) return { __sjpp: true, type: "int" + bits, value: __clampNum(res, bits) };
    return res;
};
let variables = {};
let functions = {};
let events = {};
let classes = {};
const __typeofValue = (v) => {
    if (__isWrapped(v)) return v.type;
    if (v !== null && typeof v === "object" && v.__className !== undefined) return v.__className;
    if (v instanceof Error) return "Error";
    if (Array.isArray(v)) return "list";
    if (typeof v === "number") return "int";
    if (typeof v === "string") return "str";
    if (typeof v === "boolean") return "bool";
    return null;
};
functions["typeof"] = (v) => {
    if (v === undefined) throw __err("NameError", "variable is not defined");
    return __typeofValue(v);
};
functions["join"] = (...parts) => {
    if (parts.length < 2) throw __err("ArgumentError", "join expects at least 2 arguments");
    let res = "";
    for (const p of parts) res += String(p);
    return res;
};
classes["Error"] = class {
    constructor (m) {
        this.__className = "Error"
        this.type = "error"
        this.value = { type: "error", message: m, createdAt: new Date() }
    }
}
classes["TypeError"] = class {
    constructor (m) {
        this.__className = "TypeError"
        this.type = "error"
        this.value = { type: "typeerror", message: m, createdAt: new Date() }
    }
}
classes["NameError"] = class {
    constructor (m) {
        this.__className = "NameError"
        this.type = "error"
        this.value = { type: "nameerror", message: m, createdAt: new Date() }
    }
}
classes["SyntaxError"] = class {
    constructor (m) {
        this.__className = "SyntaxError"
        this.type = "error"
        this.value = { type: "syntaxerror", message: m, createdAt: new Date() }
    }
}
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