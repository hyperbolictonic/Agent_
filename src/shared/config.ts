import rawConfig from '../../app.config.json'

/** Build-time configuration: user-facing labels and module defaults. */
export const appConfig = {
  labels: rawConfig.labels,
  modules: rawConfig.modules as Record<string, boolean>
}
