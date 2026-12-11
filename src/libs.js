import ConsoleSJPP from "./libs/console.js"
import CastSJPP from "./libs/cast.js"

const sysLib = {
    "console": ConsoleSJPP,
    "cast": CastSJPP
}

const systemLib = (name) => {
    return sysLib[name]
}

export {
    sysLib,
    systemLib
}
