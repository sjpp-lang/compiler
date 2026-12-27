const wrap = (type, value) => {
    return { __sjpp: true, type: type, value: value, defType: null, createdAt: new Date(), constat: null }
}

const unWrap = (v) => (v !== null && typeof v === "object" && v.__sjpp === true) ? unWrap(v.value) : v

const wrapRaw = (i) => {
    if (i !== null && typeof i === "object" && i.__sjpp === true) return i
    if (Array.isArray(i)) return wrap("list", i.map(wrapRaw))
    if (i !== null && typeof i === "object") return wrap("object", i)
    if (typeof i === "number") return wrap(Number.isInteger(i) ? "int" : "num", i)
    if (typeof i === "boolean") return wrap("bool", i)
    return wrap("str", String(i ?? null))
}

export {
    wrap,
    unWrap,
    wrapRaw
}