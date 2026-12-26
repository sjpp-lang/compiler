import getSettings from "../util/settings.js"

const wrap = (type, value) => {
    return { __sjpp: true, type: type, value: value, defType: null, createdAt: new Date(), constat: null }
}

const SceneSJPP = class {
    constructor (settings = {}) {
        const cfg = getSettings(settings)
        this.functions = {
            sceneOfSprite: (sprite) => {
                if (!cfg.enableScene) return
                return wrap("scene", sprite.value.scene)
            },
            renderScene: async (render, scene, param) => {
                if (!cfg.enableScene) return
                const rend = new render(scene.value, param.value)
                await rend.render()
            }
        }
        this.classes = {
            scene: class {
                constructor (data) {
                    if (!cfg.enableScene) return
                    this.data = {
                        sprites: data.value.sprites || []
                    }
                }
            },
            sprite: class {
                constructor (scene, name, code) {
                    if (!cfg.enableScene) return
                    scene.data.sprites.push(this)
                    this.scene = scene.value
                    this.name = name.value
                    this.code = code.value
                    this.data = {
                        position: { x: 0, y: 0 }
                    }
                }

                goto (x, y) {
                    if (!cfg.enableScene) return
                    this.data.position = { x: x.value, y: y.value }
                }

                x () {
                    if (!cfg.enableScene) return
                    return wrap("num", this.data.position.x)
                }

                y () {
                    if (!cfg.enableScene) return
                    return wrap("num", this.data.position.y)
                }
            }
        }
        this.exports = {}
    }
}

export default SceneSJPP