# Test the optional browser AI

1. Start the review branch with `npm ci` and `npm run dev`. The site never uses server-side CUDA; on Linux, use `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci` to skip downloading the Node runtime’s optional CUDA libraries. Open the localhost address, or use an HTTPS preview. A plain HTTP address on a public site is not sufficient for WebGPU.
2. Open **Ask a Question** and try **Who is Yahweh?** before enabling AI. The usual cited results should appear without contacting the model host.
3. Explicitly enable browser AI. The selected 4-bit Qwen weights are [483 MB](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/blob/main/onnx/model_q4f16.onnx), plus smaller setup files. Use Wi-Fi if bandwidth is limited. No installer or file in Downloads is required. The visitor’s browser runs it on their GPU, and a compatible WebGPU adapter with shader-f16 is required.
4. Ask **Who is Yahweh?** again and then **Where does that name appear?** in the same thread. Check that the model explanation is visibly separate from the passage text and that citations open the real Bible verses in context. New questions and answers should not appear in requests to Hugging Face or any inference server.
5. Try turning it off or opening a browser without a compatible GPU. Scripture search should continue to work. By default the app does not persist model weights in its own cache; normal HTTP caching can still apply. The option to remember model files is separate from chat history.

A local Qwen model can make mistakes and is not a replacement for Bible citations or the Reader. The public GitHub Pages site is not changed by a local run.
