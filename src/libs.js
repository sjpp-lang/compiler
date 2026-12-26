import ConsoleSJPP from "./libs/console.js"
import CastSJPP from "./libs/cast.js"
import SceneSJPP from "./libs/scene.js"

const sysLib = {
    "console": ConsoleSJPP,
    "cast": CastSJPP,
    "scene": SceneSJPP
}

const systemLib = (name) => {
    return sysLib[name]
}

export {
    sysLib,
    systemLib
}
