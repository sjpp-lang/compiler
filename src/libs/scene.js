import getSettings from "../util/settings.js"

const wrap = (type, value) => {
    return { __sjpp: true, type: type, value: value, defType: null, createdAt: new Date(), constat: null }
}

const un = (v) => (v !== null && typeof v === "object" && v.__sjpp === true) ? un(v.value) : v

const SceneSJPP = class {
    constructor (settings = {}) {
        const cfg = getSettings(settings)
        this.functions = {
            sceneOfSprite: (sprite) => {
                if (!cfg.enableScene) return
                return wrap("scene", un(sprite).scene)
            },
            renderScene: async (scene, param) => {
                if (!cfg.enableScene) return
                const Render = cfg.sceneRender
                if (typeof Render !== "function") {
                    throw new Error("SceneError: sceneRender is not set in settings")
                }
                const rend = new Render(un(scene), un(param))
                await rend.render()
            }
        }
        this.classes = {
            scene: class {
                constructor (data) {
                    if (!cfg.enableScene) return
                    const d = un(data)
                    this.sprites = (d !== null && typeof d === "object" && Array.isArray(d.sprites)) ? d.sprites : []
                }
            },
            sprite: class {
                constructor (scene, name, code) {
                    if (!cfg.enableScene) return
                    if (scene !== null && typeof scene === "object" && Array.isArray(scene.sprites)) {
                        scene.sprites.push(this)
                    }
                    this.scene = scene
                    this.name = un(name)
                    this.code = un(code)
                    this.position = { x: 0, y: 0 }
                }

                goto (x, y) {
                    if (!cfg.enableScene) return
                    this.position = { x: un(x), y: un(y) }
                }

                x () {
                    if (!cfg.enableScene) return
                    return wrap("num", this.position.x)
                }

                y () {
                    if (!cfg.enableScene) return
                    return wrap("num", this.position.y)
                }
            }
        }
        this.exports = {}
    }
}

export default SceneSJPP