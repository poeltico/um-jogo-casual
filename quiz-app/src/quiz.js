// Um quiz guardado: um Durable Object por quiz. A chave do quiz é secreta: quem tem o link de edição pode mudar.
import { DurableObject } from "cloudflare:workers";
import { limparQuiz } from "./regras.js";

const DIA = 24 * 60 * 60 * 1000;
const VALIDADE = 365 * DIA; // some depois de um ano sem ninguém abrir
const MAX_IMAGEM = 600 * 1024;
const MAX_IMAGENS = 150;

export class Quiz extends DurableObject {
  async renovar() {
    await this.ctx.storage.setAlarm(Date.now() + VALIDADE);
  }

  async criar() {
    if (await this.ctx.storage.get("quiz")) return false;
    await this.ctx.storage.put("quiz", limparQuiz({}));
    await this.renovar();
    return true;
  }

  async ler() {
    const q = await this.ctx.storage.get("quiz");
    if (q) await this.renovar();
    return q || null;
  }

  async gravar(dados) {
    if (!(await this.ctx.storage.get("quiz"))) return null;
    const q = limparQuiz(dados);
    await this.ctx.storage.put("quiz", q);
    // Imagens que saíram do quiz são apagadas, mas só um dia depois (uma sala aberta pode estar usando).
    const usadas = new Set(q.perguntas.map(p => p.imagem).filter(Boolean));
    for (const [k, v] of await this.ctx.storage.list({ prefix: "imginfo:" })) {
      const id = k.slice(8);
      if (!usadas.has(id) && Date.now() - v.quando > DIA) await this.ctx.storage.delete([k, "img:" + id]);
    }
    await this.renovar();
    return q;
  }

  async gravarImagem(bytes, tipo) {
    if (!(await this.ctx.storage.get("quiz"))) return { erro: 404 };
    if (!["image/jpeg", "image/png", "image/webp"].includes(tipo)) return { erro: 415 };
    if (!bytes.byteLength || bytes.byteLength > MAX_IMAGEM) return { erro: 413 };
    if ((await this.ctx.storage.list({ prefix: "imginfo:" })).size >= MAX_IMAGENS) return { erro: 507 };
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    await this.ctx.storage.put({ ["imginfo:" + id]: { tipo, quando: Date.now() }, ["img:" + id]: bytes });
    return { id };
  }

  async lerImagem(id) {
    const info = await this.ctx.storage.get("imginfo:" + id);
    if (!info) return null;
    return { tipo: info.tipo, bytes: await this.ctx.storage.get("img:" + id) };
  }

  async apagar() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
