# Test the browser AI

1. Start the review branch with `npm ci` and `npm run dev`. The site never uses server-side CUDA; on Linux, use `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci` to skip downloading the Node runtime’s optional CUDA libraries. Open the localhost address, or use an HTTPS preview. A plain HTTP address on a public site is not sufficient for WebGPU.
2. To test search without AI, open **/ask** in a browser without WebGPU and try **Who is Yahweh?**. The usual cited results should appear without contacting the model host.
3. Press **Enter** on the landing page. The black **Site loading** panel stays until Liquid is ready. If the browser cannot load it, use **Continue without AI**. Opening Ask directly starts loading without the landing screen. The selected 4-bit Liquid LFM2.5-1.2B weights are [850 MB](https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-ONNX/blob/10f72e70abf67ac0fd7ebf15bc5854726891d864/onnx/model_q4.onnx_data), plus smaller setup files. Use Wi-Fi if bandwidth is limited. No installer or file in Downloads is required. The visitor’s browser runs it on their GPU, and a compatible WebGPU adapter is required.
4. Ask **Who is Yahweh?** again and then **Where does that name appear?** in the same thread. Check that the model explanation is visibly separate from the passage text and that citations open the real Bible verses in context. New questions and answers should not appear in requests to Hugging Face or any inference server.
5. Try opening a browser without a compatible GPU. Scripture search should continue to work. By default the app does not persist model weights in its own cache; normal HTTP caching can still apply. Previously saved model files are separate from chat history.

A local Liquid LFM2.5-1.2B model can make mistakes and is not a replacement for Bible citations or the Reader. The public GitHub Pages site is not changed by a local run.

Quality check: supply John 1:1 and ask for the difference between “with God” and “was God.” Ask whether “with God” means the Word was created. Check the cited text and distinguish its wording from interpretation.

If loading fails, note the exact line in the loading panel. The browser console also logs a startup-stage diagnostic under `[Local AI]`, without question text.
