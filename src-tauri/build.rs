fn main() {
  // Guarda de segurança: no Tauri 2 o binário só empacota o frontend (`dist/`)
  // quando o recurso `custom-protocol` do crate `tauri` está ativo. Sem ele o
  // build compila como "dev" e a janela tenta abrir `http://localhost:1420`,
  // funcionando apenas com o Vite rodando.
  // `npx tauri build` (build-tauri.cmd) ativa o recurso; `cargo build --release` não.
  if std::env::var("PROFILE").as_deref() == Ok("release") && tauri_build::is_dev() {
    panic!(
      "Build de release sem `custom-protocol`: o .exe resultante abriria o devUrl \
       (http://localhost:1420) e só funcionaria com `npm run tauri dev`.\n\
       Gere o executável com `npx tauri build` (ou `build-tauri.cmd`), nunca com \
       `cargo build --release`."
    );
  }
  tauri_build::build()
}
