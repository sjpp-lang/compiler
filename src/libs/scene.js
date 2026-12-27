import getSettings from "../util/settings.js"
import { wrap, unWrap } from "../util/wrap.js"

const SceneSJPP = class {
    constructor (settings = {}) {
        const cfg = getSettings(settings)
        const disabled = () => {
            throw new Error("SceneError: scene is disabled in settings")
        }
        this.functions = {
            sceneOfSprite: (sprite) => {
                if (!cfg.enableScene) disabled()
                return wrap("scene", unWrap(sprite).scene)
            },
            renderScene: async (scene, param) => {
                if (!cfg.enableScene) disabled()
                const Render = cfg.sceneRender
                if (typeof Render !== "function") {
                    throw new Error("SceneError: sceneRender is not set in settings")
                }
                const rend = new Render(unWrap(scene), unWrap(param))
                await rend.render()
            }
        }
        this.classes = {
            scene: class {
                constructor (data) {
                    if (!cfg.enableScene) disabled()
                    const d = unWrap(data)
                    this.sprites = (d !== null && typeof d === "object" && Array.isArray(d.sprites)) ? d.sprites : []
                }
            },
            sprite: class {
                constructor (scene, name, code) {
                    if (!cfg.enableScene) disabled()
                    if (scene !== null && typeof scene === "object" && Array.isArray(scene.sprites)) {
                        scene.sprites.push(this)
                    }
                    this.scene = scene
                    this.name = unWrap(name)
                    this.code = unWrap(code)
                    this.position = { x: 0, y: 0 }
                }

                goto (x, y) {
                    this.position = { x: unWrap(x), y: unWrap(y) }
                }

                x () {
                    return wrap("num", this.position.x)
                }

                y () {
                    return wrap("num", this.position.y)
                }
            }
        }
        this.exports = {}
    }
}

export default SceneSJPP