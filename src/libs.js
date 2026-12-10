import ConsoleSJPP from "./libs/console.js"

const sysLib = {
    "console": ConsoleSJPP
}

const systemLib = (name) => {
    return sysLib[name]
}

export {
    sysLib,
    systemLib
}
