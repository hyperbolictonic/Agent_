import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

/** Small atomic JSON persistence for bots and settings. */
export class JsonStore<T> {
  constructor(
    private readonly file: string,
    private readonly fallback: () => T
  ) {}

  async read(): Promise<T> {
    try {
      return JSON.parse(await readFile(this.file, 'utf8')) as T
    } catch {
      return this.fallback()
    }
  }

  async write(value: T): Promise<void> {
    await mkdir(dirname(this.file), { recursive: true })
    const temporary = `${this.file}.tmp`
    await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    await rename(temporary, this.file)
  }
}
