import { sysLib } from "./libs.js"

const typeMap = {
    "universal": null,
    "uni": null, // analog universal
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
        this.jumpTargets = []
        this.labelCount = 0
        this.libFuncs = new Set()
        this.libClasses = new Set()
        this.awaitable = true
    }

    get scope () {
        return this.scopeDepth === 0 ? "variables" : `__sjppScope${this.scopeDepth}`
    }

    // возвращает модуль из sysLib: объект как есть, класс - инстанс с кешем
    _module (name) {
        const raw = sysLib[name]
        if (raw === undefined) {
            throw new Error(`CompilerError: unknown module "${name}"`)
        }
        if (typeof raw === "function") {
            if (this.libInstances[name] === undefined) {
                this.libInstances[name] = new raw(this.settings)
            }
            return this.libInstances[name]
        }
        return raw
    }

    collectLibCalls (parsed) {
        this.libFuncs = new Set()
        this.libClasses = new Set()
        const walk = (n) => {
            if (n === null || typeof n !== "object") return
            if (Array.isArray(n)) { n.forEach(walk); return }
            if (n.type === "import") {
                try {
                    const mod = this._module(n.module)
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
                    for (const fn of Object.keys(fns)) this.libFuncs.add(n.as + "_" + fn)
                    if (mod.classes !== undefined && mod.classes !== null && typeof mod.classes === "object") {
                        for (const className of Object.keys(mod.classes)) this.libClasses.add(n.as + "_" + className)
                    }
                } catch (e) { /* unknown module - ошибка упадёт позже в compileStatement */ }
            }
            if (n.type === "import-from") {
                try {
                    const mod = this._module(n.module)
                    const exp = mod.exports
                    if (exp !== undefined && exp !== null && typeof exp === "object" && typeof exp[n.key] === "function") {
                        this.libFuncs.add(n.as)
                    }
                } catch (e) { /* аналогично */ }
            }
            for (const k in n) walk(n[k])
        }
        walk(parsed)
    }

    compileValue (valueToken) {
        if (valueToken.type === "STRING") {
            return `__wrapF(${JSON.stringify(valueToken.value)}, "str")`
        }
        if (valueToken.type === "CHAR") {
            return `__wrapF(${JSON.stringify(valueToken.value)}, "str8")`
        }
        if (valueToken.type === "NUMBER") {
            const raw = valueToken.value
            if (!/^\d+(\.\d+)?$/.test(raw)) {
                throw new SyntaxError(`SyntaxError: invalid number "${raw}"`)
            }
            const t = raw.includes(".") ? "num" : "int"
            return `__wrapF(${raw}, "${t}")`
        }
        if (valueToken.type === "TRUE") {
            return `__wrapF(true, "bool")`
        }
        if (valueToken.type === "FALSE") {
            return `__wrapF(false, "bool")`
        }
        if (valueToken.type === "VARIABLE") {
            const name = JSON.stringify(valueToken.value)
            if (valueToken.value === "keys") {
                return (
                    `(() => { const h = __varOwner(${this.scope}, ${name}); ` +
                    `if (h !== undefined) return { __sjpp: true, type: h.type, value: h.value.value, defType: h.defType, createdAt: h.createdAt, constat: h.constat }; ` +
                    `return __keysSnapshot(); })()`
                )
            }
            return (
                `(() => { const h = __varOwner(${this.scope}, ${name}); ` +
                `if (h === undefined) throwNameError(${name}); ` +
                `return { __sjpp: true, type: h.type, value: h.value.value, defType: h.defType, createdAt: h.createdAt, constat: h.constat }; })()`
            )
        }
        if (valueToken.type === "THIS") {
            return `__wrapIf(this)`
        }
        if (valueToken.type === "NEW") {
            const isLib = this.libClasses.has(valueToken.name)
            const args = valueToken.args
                .map(a => isLib ? `__deepUnwrap(__unwrap(${this.compileValue(a)}))` : this.compileValue(a))
                .join(", ")
            return `__wrapF(new classes["${valueToken.name}"](${args}), "${valueToken.name}")`
        }
        if (valueToken.type === "PRE_INC" || valueToken.type === "PRE_DEC") {
            const name = JSON.stringify(valueToken.name)
            const delta = valueToken.type === "PRE_INC" ? "+ 1" : "- 1"
            return (
                `(() => { ` +
                `const __owner = __varOwner(${this.scope}, ${name}); ` +
                `if (__owner === undefined) throwNameError(${name}); ` +
                `if (__owner.constat === true) throw __err("ConstError", "cannot assign to constant ${valueToken.name}"); ` +
                `__owner.value = __wrapF(__applyType(__unwrap(__owner.value) ${delta}, __owner.type), __owner.type); ` +
                `return __owner.value; ` +
                `})()`
            )
        }
        if (valueToken.type === "POST_INCDEC") {
            // по дизайну языка постфиксные ++/-- не возвращают значение:
            // они допустимы только как инструкция (парсер превращает их в incdec),
            // а здесь мы попадаем только если постфикс использован внутри выражения
            throw new Error(`CompilerError: postfix "${valueToken.op}" does not return a value; use prefix form (${valueToken.op}${valueToken.name}) instead`)
        }
        if (valueToken.type === "FUNC_CALL") {
            if (valueToken.name === "typeof") {
                const args = valueToken.args
                    .map(a => this.compileValue(a))
                    .join(", ")
                return `functions["typeof"](${args})`
            }
            const isLib = this.libFuncs.has(valueToken.name)
            const args = valueToken.args
                .map(a => isLib ? `__deepUnwrap(__unwrap(${this.compileValue(a)}))` : this.compileValue(a))
                .join(", ")
            return `functions[${JSON.stringify(valueToken.name)}](${args})`
        }
        if (valueToken.type === "CALL") {
            const callee = this.compileValue(valueToken.callee)
            const args = valueToken.args
                .map(a => this.compileValue(a))
                .join(", ")
            return `__call(${callee}, [${args}])`
        }
        if (valueToken.type === "PROP_CALL") {
            const target = this.compileValue(valueToken.target)
            const args = valueToken.args
                .map(a => this.compileValue(a))
                .join(", ")
            return `__method(${target}, ${JSON.stringify(valueToken.method)}, [${args}])`
        }
        if (valueToken.type === "MATH") {
            const l = this.compileValue(valueToken.left)
            const r = this.compileValue(valueToken.right)
            return `__arith(${JSON.stringify(valueToken.op)}, ${l}, ${r})`
        }
        if (valueToken.type === "NOT") {
            return `__wrapF(!__unwrap(${this.compileValue(valueToken.value)}), "bool")`
        }
        if (valueToken.type === "UNARY_MINUS") {
            return `__neg(${this.compileValue(valueToken.value)})`
        }
        if (valueToken.type === "LIST") {
            const items = valueToken.items
                .map(i => this.compileValue(i))
                .join(", ")
            return `__mkList([${items}])`
        }
        if (valueToken.type === "OBJECT") {
            const props = valueToken.props
                .map(p => `${JSON.stringify(p.key)}: ${this.compileValue(p.value)}`)
                .join(", ")
            return `__mkObject({ ${props} })`
        }
        if (valueToken.type === "INDEX") {
            return `__idx(${this.compileValue(valueToken.target)}, ${this.compileValue(valueToken.index)})`
        }
        if (valueToken.type === "PROP") {
            if (valueToken.private === true && valueToken.target.type === "THIS") {
                return `__wrapIf(this.#${valueToken.key}, __typeofValue(this.#${valueToken.key}))`
            }
            return `__prop(${this.compileValue(valueToken.target)}, ${JSON.stringify(valueToken.key)})`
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
            const defTypeExpr = type !== null ? JSON.stringify(type) : "null"
            const name = JSON.stringify(node.name)
            const holder = `${this.scope}[${name}]`
            return (
                `(() => { ` +
                `const __prev = Object.hasOwn(${this.scope}, ${name}) ? ${this.scope}[${name}] : undefined; ` +
                `if (__prev !== undefined && __prev.constat === true) throw __err("ConstError", "cannot redeclare constant ${node.name}"); ` +
                `const __v = ${value}; const __t = ${typeExpr}; const __val = __applyType(__unwrap(__v), __t); ` +
                `${holder} = { type: __t, defType: ${defTypeExpr}, value: __wrapF(__val, __t), createdAt: new Date(Date.now()), constat: ${constat} }; })();\n`
            )
        }

        if (node.type === "assign") {
            const name = JSON.stringify(node.name)
            const value = this.compileValue(node.value)
            return (
                `(() => { const __owner = __varOwner(${this.scope}, ${name}); ` +
                `if (__owner === undefined) throw new Error("NameError: variable ${node.name} is not defined"); ` +
                `if (__owner.constat === true) throw new Error("ConstError: cannot assign to constant ${node.name}"); ` +
                `const __v = ${value}; const __t = __owner.defType ?? __typeOf(__v); const __val = __applyType(__unwrap(__v), __t); ` +
                `__owner.type = __t; __owner.value = __wrapF(__val, __t); })();\n`
            )
        }

        if (node.type === "compound-assign") {
            const op = JSON.stringify(node.op.slice(0, -1))
            if (node.name !== undefined) {
                const name = JSON.stringify(node.name)
                return (
                    `(() => { const __owner = __varOwner(${this.scope}, ${name}); ` +
                    `if (__owner === undefined) throw new Error("NameError: variable ${node.name} is not defined"); ` +
                    `if (__owner.constat === true) throw new Error("ConstError: cannot assign to constant ${node.name}"); ` +
                    `const __v = __arith(${op}, __owner.value, ${this.compileValue(node.value)}); ` +
                    `const __t = __owner.defType ?? __typeOf(__v); ` +
                    `__owner.type = __t; __owner.value = __wrapF(__applyType(__unwrap(__v), __t), __t); })();\n`
                )
            }
            if (node.target.private === true && node.target.target.type === "THIS") {
                const key = node.target.key
                return `this.#${key} = __arith(${op}, this.#${key}, ${this.compileValue(node.value)});\n`
            }
            const objExpr = this.compileValue(node.target.target)
            const valExpr = this.compileValue(node.value)
            if (node.target.index !== undefined) {
                const idxExpr = this.compileValue(node.target.index)
                return (
                    `(() => { const __t = ${objExpr}; const __i = ${idxExpr}; ` +
                    `__idxSet(__t, __i, __arith(${op}, __idx(__t, __i), ${valExpr})); })();\n`
                )
            }
            const key = JSON.stringify(node.target.key)
            return (
                `(() => { const __t = ${objExpr}; ` +
                `__propSet(__t, ${key}, __arith(${op}, __prop(__t, ${key}), ${valExpr})); })();\n`
            )
        }

        if (node.type === "incdec") {
            const name = JSON.stringify(node.name)
            const delta = node.op === "++" ? "+ 1" : "- 1"
            return (
                `(() => { const __owner = __varOwner(${this.scope}, ${name}); ` +
                `if (__owner === undefined) throw new Error("NameError: variable ${node.name} is not defined"); ` +
                `if (__owner.constat === true) throw new Error("ConstError: cannot assign to constant ${node.name}"); ` +
                `__owner.value = __wrapF(__applyType(__unwrap(__owner.value) ${delta}, __owner.type), __owner.type); })();\n`
            )
        }

        if (node.type === "index-assign") {
            const listExpr = this.compileValue(node.target.target)
            const idxExpr = this.compileValue(node.target.index)
            const valExpr = this.compileValue(node.value)
            return `__idxSet(${listExpr}, ${idxExpr}, ${valExpr});\n`
        }

        if (node.type === "prop-assign") {
            if (node.target.private === true && node.target.target.type === "THIS") {
                return `this.#${node.target.key} = ${this.compileValue(node.value)};\n`
            }
            const objExpr = this.compileValue(node.target.target)
            const valExpr = this.compileValue(node.value)
            return `__propSet(${objExpr}, ${JSON.stringify(node.target.key)}, ${valExpr});\n`
        }

        if (node.type === "method-call") {
            const target = this.compileValue(node.target)
            const args = node.args
                .map(a => this.compileValue(a))
                .join(", ")
            return `__method(${target}, ${JSON.stringify(node.method)}, [${args}]);\n`
        }

        if (node.type === "call-statement") {
            const callee = this.compileValue(node.callee)
            const args = node.args
                .map(a => this.compileValue(a))
                .join(", ")
            return `__call(${callee}, [${args}]);\n`
        }

        if (node.type === "wait") {
            const msCode = this.compileValue(node.ms)
            if (this.awaitable) {
                return `await __wait(__unwrap(${msCode}));\n`
            }
            throw new Error(`CompilerError: "wait" is not allowed inside functions, constructors or class methods (only at top level, in loops and event handlers)`)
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
                `${holder} = { type: __typeofValue(__e) ?? "Error", defType: __typeofValue(__e) ?? "Error", value: __wrapIf(__e, __typeofValue(__e)), createdAt: new Date(Date.now()), constat: false };\n` +
                `${catchBodyCode}}\n`
            )
        }

        if (node.type === "event-create") {
            const eventName = JSON.stringify(node.name)
            const parentScope = this.scope
            this.scopeDepth++
            const savedTargets = this.jumpTargets
            const savedAwait = this.awaitable
            this.jumpTargets = []
            const scopeName = `__sjppScope${this.scopeDepth}`
            const body = node.body
                .map(stmt => this.compileStatement(stmt))
                .join("")
            this.scopeDepth--
            this.jumpTargets = savedTargets
            this.awaitable = savedAwait
            return (
                `events[${eventName}] = events[${eventName}] || [];\n` +
                `events[${eventName}].push(async () => {\n` +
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
            const globalParent = this.scope
            this.scopeDepth++
            const savedTargets = this.jumpTargets
            const savedAwait = this.awaitable
            this.jumpTargets = []
            const scopeName = `__sjppScope${this.scopeDepth}`
            const makeParams = (params) => params
                .map((p, idx) => `const __pw${idx} = __wrapIf(args[${idx}]); ${scopeName}[${JSON.stringify(p)}] = { type: __typeOf(__pw${idx}), defType: __typeOf(__pw${idx}), value: __pw${idx}, createdAt: new Date(Date.now()), constat: false };`)
                .join("\n")
            // поля и конструктор синхронные
            this.awaitable = false
            const fieldsCode = node.privateFields
                .map(f => f.init !== null ? `#${f.name} = ${this.compileValue(f.init)};` : `#${f.name};`)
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
            this.scopeDepth--
            this.jumpTargets = savedTargets
            this.awaitable = savedAwait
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
            const isLib = this.libClasses.has(node.name)
            const args = node.args.map(a => isLib ? `__deepUnwrap(__unwrap(${this.compileValue(a)}))` : this.compileValue(a)).join(", ")
            return `__wrapF(new classes["${node.name}"](${args}), "${node.name}");\n`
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
            const n = this.labelCount++
            const brkLabel = `__sjppLoop${n}`
            const contLabel = `__sjppCont${n}`
            this.jumpTargets.push({ kind: "for", break: brkLabel, continue: contLabel })
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            const actionCode = node.action.map(stmt => this.compileStatement(stmt)).join("")
            this.jumpTargets.pop()
            const condLine = node.cond === null ? "" : `if (!__unwrap(${this.compileValue(node.cond)})) break;\n`
            const tick = this.awaitable ? "await __tick();\n" : ""
            return `${initCode}${brkLabel}: for (;;) {\n${condLine}${contLabel}: {\n${bodyCode}}\n${tick}${actionCode}}\n`
        }

        if (node.type === "while") {
            this.jumpTargets.push({ kind: "loop", break: "plain", continue: "plain" })
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            this.jumpTargets.pop()
            const condExpr = node.cond === null ? "true" : `__unwrap(${this.compileValue(node.cond)})`
            const tick = this.awaitable ? "await __tick();\n" : ""
            return `while (${condExpr}) {\n${bodyCode}${tick}}\n`
        }

        if (node.type === "repeat") {
            const timesCode = this.compileValue(node.times)
            this.jumpTargets.push({ kind: "loop", break: "plain", continue: "plain" })
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            this.jumpTargets.pop()
            if (this.awaitable) {
                return (
                    `await (async () => { const __n = Math.trunc(Number(__unwrap(${timesCode}))); ` +
                    `if (Number.isNaN(__n)) throw __err("TypeError", "repeat expects a number"); ` +
                    `for (let __i = 0; __i < __n; __i++) { ${bodyCode} await __tick(); } })();\n`
                )
            }
            return (
                `(() => { const __n = Math.trunc(Number(__unwrap(${timesCode}))); ` +
                `if (Number.isNaN(__n)) throw __err("TypeError", "repeat expects a number"); ` +
                `for (let __i = 0; __i < __n; __i++) { ${bodyCode} } })();\n`
            )
        }

        if (node.type === "switch") {
            const valueCode = this.compileValue(node.value)
            const swLabel = `__sjppSwitch${this.labelCount++}`
            this.jumpTargets.push({ kind: "switch", break: swLabel })
            const buildBranch = (idx) => {
                if (idx >= node.cases.length) {
                    if (node.else === null) return ""
                    return `else {\n${node.else.map(stmt => this.compileStatement(stmt)).join("")}}\n`
                }
                const c = node.cases[idx]
                const bodyCode = c.body.map(stmt => this.compileStatement(stmt)).join("")
                const head = `if (__sv === __unwrap(${this.compileValue(c.cond)})) {\n${bodyCode}}\n`
                const tail = buildBranch(idx + 1)
                return tail === "" ? head : head + `else ${tail}`
            }
            const branches = buildBranch(0)
            this.jumpTargets.pop()
            const open = this.awaitable ? "await (async () => { " : "(() => { "
            return `${open}const __sv = __unwrap(${valueCode}); ${swLabel}: { ${branches}} })();\n`
        }

        if (node.type === "foreach") {
            const scopeName = `__sjppScope${this.scopeDepth + 1}`
            const parentScope = this.scope
            const itemsCode = this.compileValue(node.items)
            this.scopeDepth++
            this.jumpTargets.push({ kind: "loop", break: "plain", continue: "plain" })
            const bodyCode = node.body.map(stmt => this.compileStatement(stmt)).join("")
            this.jumpTargets.pop()
            this.scopeDepth--
            if (this.awaitable) {
                return (
                    `await (async () => { const __items = __unwrap(${itemsCode}); ` +
                    `if (!Array.isArray(__items) && typeof __items !== "string") throw __err("TypeError", "foreach expects a list or str"); ` +
                    `for (const __item of __items) { ` +
                    `const __wItem = __wrapIf(__item); ` +
                    `const ${scopeName} = Object.create(${parentScope}); ` +
                    `${scopeName}[${JSON.stringify(node.name)}] = { type: __typeOf(__wItem), defType: __typeOf(__wItem), value: __wItem, createdAt: new Date(Date.now()), constat: false }; ` +
                    `${bodyCode} await __tick(); } })();\n`
                )
            }
            return (
                `(() => { const __items = __unwrap(${itemsCode}); ` +
                `if (!Array.isArray(__items) && typeof __items !== "string") throw __err("TypeError", "foreach expects a list or str"); ` +
                `for (const __item of __items) { ` +
                `const __wItem = __wrapIf(__item); ` +
                `const ${scopeName} = Object.create(${parentScope}); ` +
                `${scopeName}[${JSON.stringify(node.name)}] = { type: __typeOf(__wItem), defType: __typeOf(__wItem), value: __wItem, createdAt: new Date(Date.now()), constat: false }; ` +
                `${bodyCode}} })();\n`
            )
        }

        if (node.type === "break") {
            const top = this.jumpTargets[this.jumpTargets.length - 1]
            if (top === undefined) {
                throw new Error(`CompilerError: break outside loop or switch`)
            }
            return top.break === "plain" ? `break;\n` : `break ${top.break};\n`
        }

        if (node.type === "continue") {
            const loopCtx = [...this.jumpTargets].reverse().find(c => c.kind === "for" || c.kind === "loop")
            if (loopCtx === undefined) {
                throw new Error(`CompilerError: continue outside loop`)
            }
            return loopCtx.continue === "plain" ? `continue;\n` : `break ${loopCtx.continue};\n`
        }

        if (node.type === "func-create") {
            const parentScope = this.scope
            this.scopeDepth++
            const savedTargets = this.jumpTargets
            const savedAwait = this.awaitable
            this.jumpTargets = []
            this.awaitable = false
            const scopeName = `__sjppScope${this.scopeDepth}`
            const paramsCode = node.params
                .map((p, idx) => `const __pw${idx} = __wrapIf(args[${idx}]); ${scopeName}[${JSON.stringify(p)}] = { type: __typeOf(__pw${idx}), defType: __typeOf(__pw${idx}), value: __pw${idx}, createdAt: new Date(Date.now()), constat: false };`)
                .join("\n")
            const body = node.body
                .map(stmt => this.compileStatement(stmt))
                .join("")
            this.scopeDepth--
            this.jumpTargets = savedTargets
            this.awaitable = savedAwait
            return `functions[${JSON.stringify(node.name)}] = (...args) => {\nconst ${scopeName} = Object.create(${parentScope});\n${paramsCode ? paramsCode + "\n" : ""}${body}};\n`
        }

        if (node.type === "import") {
            const raw = sysLib[node.module]
            if (raw === undefined) {
                throw new Error(`CompilerError: unknown module "${node.module}"`)
            }
            const isClass = typeof raw === "function"
            const mod = this._module(node.module)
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
            const mod = this._module(node.module)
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
                `(() => { const __v = ${libPath}; const __t = __typeofValue(__v); ` +
                `variables[${alias}] = { type: __t, defType: __t, value: __wrapF(__v, __t), createdAt: new Date(Date.now()), constat: false }; })();\n`
            )
        }

        throw new Error(`CompilerError: unknown node type: ${node.type}`)
    }

    compile (parsed) {
        this.scopeDepth = 0
        this.jumpTargets = []
        this.labelCount = 0
        this.awaitable = true
        this.collectLibCalls(parsed)
        let result = `(async () => {
/* Compiled with SJP++ Compiler
SJP++ is new programming language. */
const __BITS = { int4: 4, int8: 8, int16: 16, int24: 24, int32: 32, int40: 40, int48: 48, int56: 56, int64: 64, num4: 4, num8: 8, num16: 16, num24: 24, num32: 32, num40: 40, num48: 48, num56: 56, num64: 64 };
const __isWrapped = (v) => v !== null && typeof v === "object" && v.__sjpp === true;
const __unwrap = (v) => __isWrapped(v) ? v.value : v;
const __typeOf = (v) => __isWrapped(v) ? v.type : null;
const __typeofValue = (v) => {
    if (__isWrapped(v)) return v.type;
    if (v !== null && typeof v === "object" && v.__className !== undefined) return v.__className;
    if (v instanceof Error) return "Error";
    if (Array.isArray(v)) return "list";
    if (typeof v === "number") return Number.isInteger(v) ? "int" : "num";
    if (typeof v === "string") return "str";
    if (typeof v === "boolean") return "bool";
    return null;
};
const __wrapF = (v, t) => ({ __sjpp: true, type: t ?? __typeofValue(v), value: v, defType: null, createdAt: new Date(), constat: null });
const __wrapIf = (v, t) => __isWrapped(v) ? v : __wrapF(v, t);
const __deepUnwrap = (v) => {
    if (__isWrapped(v)) return __deepUnwrap(v.value);
    if (Array.isArray(v)) return v.map(__deepUnwrap);
    return v;
};
const __mkList = (items) => ({ __sjpp: true, type: "list", value: items });
const __mkObject = (obj) => { const o = Object.create(null); for (const k in obj) o[k] = obj[k]; return { __sjpp: true, type: "object", value: o } };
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
    const fn = __unwrap(f);
    if (typeof fn !== "function") throw __err("TypeError", "cannot call non-function value");
    return __wrapIf(fn(...args));
};
const __idx = (l, i) => {
    const list = __unwrap(l);
    if (!Array.isArray(list) && typeof list !== "string") throw __err("TypeError", "cannot index non-list value");
    const n = Math.trunc(Number(__unwrap(i)));
    if (Number.isNaN(n)) throw __err("IndexError", "index is not a number");
    if (n < 0 || n >= list.length) throw __err("IndexError", "index " + n + " out of bounds (length " + list.length + ")");
    if (typeof list === "string") return __wrapF(list[n], "str");
    return __wrapIf(list[n]);
};
const __idxSet = (l, i, v) => {
    const list = __unwrap(l);
    if (!Array.isArray(list)) throw __err("TypeError", "cannot set index of non-list value");
    const n = Math.trunc(Number(__unwrap(i)));
    if (Number.isNaN(n) || n < 0 || n >= list.length) throw __err("IndexError", "index " + n + " out of bounds (length " + list.length + ")");
    list[n] = __wrapIf(v);
};
const __method = (target, name, args) => {
    const t = __unwrap(target);
    if (typeof t === "string") {
        if (name === "length") return __wrapF(t.length, "int");
        if (name === "split") {
            if (args.length !== 1) throw __err("ArgumentError", "split expects 1 argument, got " + args.length);
            return __wrapF(t.split(String(__unwrap(args[0]))).map(s => __wrapF(s, "str")), "list");
        }
        if (name === "replace") {
            if (args.length !== 2) throw __err("ArgumentError", "replace expects 2 arguments, got " + args.length);
            const from = String(__unwrap(args[0]));
            const idx = t.indexOf(from);
            if (idx === -1) return __wrapF(t, "str");
            return __wrapF(t.slice(0, idx) + String(__unwrap(args[1])) + t.slice(idx + from.length), "str");
        }
        if (name === "replaceAll") {
            if (args.length !== 2) throw __err("ArgumentError", "replaceAll expects 2 arguments, got " + args.length);
            return __wrapF(t.split(String(__unwrap(args[0]))).join(String(__unwrap(args[1]))), "str");
        }
        if (name === "upper") return __wrapF(t.toUpperCase(), "str");
        if (name === "lower") return __wrapF(t.toLowerCase(), "str");
        if (name === "contains") {
            if (args.length !== 1) throw __err("ArgumentError", "contains expects 1 argument, got " + args.length);
            return __wrapF(t.includes(String(__unwrap(args[0]))), "bool");
        }
        throw __err("PropertyError", "no method \\"" + name + "\\" on str");
    }
    if (Array.isArray(t)) {
        if (name === "push") {
            for (const x of args) t.push(__wrapIf(x));
            return __wrapF(t.length, "int");
        }
        if (name === "pop") {
            if (t.length === 0) throw __err("IndexError", "pop from empty list");
            return __wrapIf(t.pop());
        }
        if (name === "get") {
            if (args.length !== 1) throw __err("ArgumentError", "get expects 1 argument, got " + args.length);
            return __idx(t, args[0]);
        }
        if (name === "set") {
            if (args.length !== 2) throw __err("ArgumentError", "set expects 2 arguments, got " + args.length);
            __idxSet(t, args[0], args[1]);
            return __wrapIf(args[1]);
        }
        if (name === "clear") {
            t.length = 0;
            return __wrapF(t, "list");
        }
        if (name === "reverse") {
            t.reverse();
            return __wrapF(t, "list");
        }
        if (name === "toSorted") {
            if (args.length > 1) throw __err("ArgumentError", "toSorted expects at most 1 argument, got " + args.length);
            const copy = t.slice();
            if (args.length === 1) {
                const fn = __unwrap(args[0]);
                if (typeof fn !== "function") throw __err("TypeError", "toSorted comparator must be a function");
                copy.sort((a, b) => Number(__unwrap(fn(__wrapIf(a), __wrapIf(b)))));
            } else {
                copy.sort((a, b) => {
                    const av = __deepUnwrap(a);
                    const bv = __deepUnwrap(b);
                    if (typeof av === "number" && typeof bv === "number") return av - bv;
                    const as = String(av);
                    const bs = String(bv);
                    return as < bs ? -1 : as > bs ? 1 : 0;
                });
            }
            return __wrapF(copy, "list");
        }
        if (name === "indexOf") {
            if (args.length !== 1) throw __err("ArgumentError", "indexOf expects 1 argument, got " + args.length);
            const needle = __deepUnwrap(__unwrap(args[0]));
            return __wrapF(t.findIndex(e => __deepUnwrap(e) === needle), "int");
        }
        throw __err("PropertyError", "no method \\"" + name + "\\" on list");
    }
    if (t !== null && typeof t === "object") {
        if (name === "keys") {
            return __wrapF(Object.keys(t), "list")
        }
        if (name === "values") {
            return __wrapF(Object.values(t), "list")
        }
        if (typeof t[name] === "function") {
            const res = t[name](...args);
            return __wrapIf(res);
        }
        throw __err("PropertyError", "no method \\"" + name + "\\"");
    }
    throw __err("TypeError", "cannot call method \\"" + name + "\\" on non-object value");
};
const __prop = (o, k) => {
    const t = __unwrap(o);
    if (typeof t === "string" || Array.isArray(t)) {
        if (k === "length") return __wrapF(t.length, "int");
        throw __err("PropertyError", "no property \\"" + k + "\\" on " + (typeof t === "string" ? "str" : "list"));
    }
    if (t === null || typeof t !== "object") throw __err("TypeError", "cannot read property of non-object");
    if (!(k in t)) throw __err("PropertyError", "no property \\"" + k + "\\"");
    return __wrapIf(t[k]);
};
const __propSet = (o, k, v) => {
    const t = __unwrap(o);
    if (t === null || typeof t !== "object" || Array.isArray(t) || typeof t === "string") throw __err("TypeError", "cannot set property of non-object");
    if (k === "__proto__") throw __err("PropertyError", "cannot set property \\"__proto__\\"");
    t[k] = __wrapIf(v);
};
const __clampNum = (n, b) => {
    const num = Number(n);
    if (Number.isNaN(num)) return 0;
    const size = 2 ** b;
    return ((num % size) + size) % size;
};
const __applyType = (v, t) => {
    if (t === "int" && typeof v === "number") return Math.trunc(v);
    if (__BITS[t] !== undefined) {
        const clamped = __clampNum(v, __BITS[t]);
        return t.startsWith("int") ? Math.trunc(clamped) : clamped;
    }
    return v;
};
const __neg = (v) => {
    const w = __unwrap(v);
    if (typeof w !== "number") throw __err("TypeError", "cannot negate non-number value");
    const t = __typeOf(v) ?? __typeofValue(-w);
    return __wrapF(__applyType(-w, t), t);
};
const __arith = (op, l, r) => {
    const lv = __unwrap(l);
    const rv = __unwrap(r);
    const lt = __typeOf(l) ?? __typeofValue(lv);
    const rt = __typeOf(r) ?? __typeofValue(rv);
    if (op === "==") return __wrapF(lv == rv, "bool");
    if (op === "===") return __wrapF(lv === rv, "bool");
    if (op === "!=") return __wrapF(lv != rv, "bool");
    if (op === "!==") return __wrapF(lv !== rv, "bool");
    if (op === "<") return __wrapF(lv < rv, "bool");
    if (op === ">") return __wrapF(lv > rv, "bool");
    if (op === "<=") return __wrapF(lv <= rv, "bool");
    if (op === ">=") return __wrapF(lv >= rv, "bool");
    if (op === "&&") return __wrapF(Boolean(lv) && Boolean(rv), "bool");
    if (op === "||") return __wrapF(Boolean(lv) || Boolean(rv), "bool");
    let res;
    if (op === "+") {
        if (Array.isArray(lv) || Array.isArray(rv)) throw __err("TypeError", "cannot add lists");
        if (typeof lv === "string" || typeof rv === "string") {
            return __wrapF(String(lv) + String(rv), "str");
        }
        res = lv + rv;
    }
    else if (op === "-") res = lv - rv;
    else if (op === "*") res = lv * rv;
    else if (op === "/") res = lv / rv;
    else if (op === "%") res = lv % rv;
    else if (op === "**") res = lv ** rv;
    else throw __err("CompilerError", "unknown operator " + op);
    const bits = Math.max(__BITS[lt] || 0, __BITS[rt] || 0);
    if (bits > 0) {
        const isNum = !Number.isInteger(res) || (typeof lt === "string" && lt.startsWith("num")) || (typeof rt === "string" && rt.startsWith("num"));
        const t = (isNum ? "num" : "int") + bits;
        return __wrapF(__applyType(res, t), t);
    }
    return __wrapF(res, __typeofValue(res));
};
let variables = {};
let functions = {};
let events = {};
let classes = {};
functions["typeof"] = (v) => {
    if (v === undefined) throw __err("NameError", "variable is not defined");
    return __wrapF(__typeofValue(v), "str");
};
functions["join"] = (...parts) => {
    if (parts.length < 2) throw __err("ArgumentError", "join expects at least 2 arguments");
    let res = "";
    for (const p of parts) res += String(__unwrap(p));
    return __wrapF(res, "str");
};
functions["isConstat"] = (v) => {
    return __wrapF(Boolean(v.constat), "bool")
}
classes["Error"] = class {
    constructor (m) {
        this.__className = "Error"
        this.type = "error"
        this.value = { type: "error", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["TypeError"] = class {
    constructor (m) {
        this.__className = "TypeError"
        this.type = "typeerror"
        this.value = { type: "typeerror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["NameError"] = class {
    constructor (m) {
        this.__className = "NameError"
        this.type = "nameerror"
        this.value = { type: "nameerror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["SyntaxError"] = class {
    constructor (m) {
        this.__className = "SyntaxError"
        this.type = "syntaxerror"
        this.value = { type: "syntaxerror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["IndexError"] = class {
    constructor (m) {
        this.__className = "IndexError"
        this.type = "error"
        this.value = { type: "indexerror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["ArgumentError"] = class {
    constructor (m) {
        this.__className = "ArgumentError"
        this.type = "error"
        this.value = { type: "argumenterror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["PropertyError"] = class {
    constructor (m) {
        this.__className = "PropertyError"
        this.type = "propertyerror"
        this.value = { type: "propertyerror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["ConstError"] = class {
    constructor (m) {
        this.__className = "ConstError"
        this.type = "consterror"
        this.value = { type: "consterror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["EventError"] = class {
    constructor (m) {
        this.__className = "EventError"
        this.type = "eventerror"
        this.value = { type: "eventerror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["CompilerError"] = class {
    constructor (m) {
        this.__className = "CompilerError"
        this.type = "error"
        this.value = { type: "compilererror", message: __unwrap(m), createdAt: new Date() }
    }
}
classes["PrivateError"] = class {
    constructor (m) {
        this.__className = "PrivateError"
        this.type = "privateerror"
        this.value = { type: "privateerror", message: __unwrap(m), createdAt: new Date() }
    }
}
const __rawLibs = globalThis.__sjppLibs || {};
const __sjppSettings = globalThis.__sjppSettings || {};
const __keysState = (__sjppSettings !== null && typeof __sjppSettings === "object" && __sjppSettings.keys !== null && typeof __sjppSettings.keys === "object") ? __sjppSettings.keys : {};
const __keysSnapshot = () => {
    const o = Object.create(null);
    o.up = __wrapF(Boolean(__keysState.up), "bool");
    o.down = __wrapF(Boolean(__keysState.down), "bool");
    o.left = __wrapF(Boolean(__keysState.left), "bool");
    o.right = __wrapF(Boolean(__keysState.right), "bool");
    for (const k in __keysState) {
        if (!(k in o)) o[k] = __wrapF(Boolean(__keysState[k]), "bool");
    }
    return __wrapF(o, "object");
};
const __frameMs = (typeof __sjppSettings.frameMs === "number" && __sjppSettings.frameMs >= 0) ? __sjppSettings.frameMs : 16;
const __stopped = () => (typeof __sjppSettings.shouldStop === "function" && __sjppSettings.shouldStop() === true);
const __tick = async () => {
    if (__stopped()) throw __err("StopError", "execution stopped");
    await new Promise((resolve) => setTimeout(resolve, __frameMs));
    if (__stopped()) throw __err("StopError", "execution stopped");
};
const __wait = async (ms) => {
    let left = Math.trunc(Number(ms));
    if (Number.isNaN(left)) throw __err("TypeError", "wait expects a number of milliseconds");
    if (left < 0) left = 0;
    while (left > 0) {
        const step = Math.min(left, __frameMs);
        await new Promise((resolve) => setTimeout(resolve, step));
        if (__stopped()) throw __err("StopError", "execution stopped");
        left -= step;
    }
};
const __libs = {};
for (const name in __rawLibs) {
    const mod = __rawLibs[name]
    __libs[name] = typeof mod === "function" ? new mod(__sjppSettings) : mod
}
`
        for (let i = 0; i < parsed.length; i++) {
            result += this.compileStatement(parsed[i])
        }
        result += `\n})()`
        return result
    }

    async exec (parsed) {
        const compiled = this.compile(parsed)
        globalThis.__sjppLibs = sysLib
        globalThis.__sjppSettings = this.settings
        await new Function(compiled)()
    }
}

export default compiler