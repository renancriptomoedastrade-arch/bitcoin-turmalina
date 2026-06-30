import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Increase the payload size limit to accept base64 image receipts (e.g., up to 10MB)
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Initialize Gemini client securely with server environment variable
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // REST API Endpoints go before the Vite/Static middlewares
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // PIX Receipt Analyzer Endpoint
  app.post("/api/pix/verify-receipt", async (req, res) => {
    try {
      const { fileData, mimeType, expectedAmount, expectedTxId, pendingTransactions } = req.body;

      if (!fileData || !mimeType) {
        return res.status(400).json({
          error: "Por favor, envie o comprovante de transação Pix em formato de imagem."
        });
      }

      // Extract raw base64 data by removing any prefix (e.g., 'data:image/png;base64,')
      let base64Image = fileData;
      if (fileData.includes(";base64,")) {
        base64Image = fileData.split(";base64,")[1];
      }

      let pendingHint = "";
      if (pendingTransactions && Array.isArray(pendingTransactions) && pendingTransactions.length > 0) {
        pendingHint = `\n\nIMPORTANTE - BUSCA AUTOMÁTICA DE ID: 
O sistema possui as seguintes transações Pix pendentes criadas pelo usuário. Analise a imagem e compare com esta lista para identificar qual delas está sendo comprovada por esta transferência:
${pendingTransactions.map((t: any) => `- ID do Depósito no Sistema: "${t.txId}" (Valor Esperado: R$ ${t.amount})`).join("\n")}

Se o comprovante contiver o ID no sistema ("TMX-...") ou se o VALOR (R$) do comprovante for exatamente igual ao Valor Esperado de alguma delas, você deve preencher o campo "txId" com esse ID de Depósito correspondente (ex: "TMX-XXXXXX"). Caso contrário, preencha com o ID de autenticação/End-To-End da própria transação bancária original do Pix que encontrar impresso no comprovante.`;
      }

      const promptString = `Analise detalhadamente este comprovante de transação PIX (image/screenshot). 
Extraia todas as informações necessárias para validar este pagamento de depósito.
Verifique especificamente:
1. Se é um comprovante PIX válido de transação CONCLUÍDA/SUCESSO (transferência enviada, paga ou liquidada). Atenção: agendamentos ("PIX Agendado") não são considerados comprovantes de pagamento completo.
2. O valor exato transferido em Reais (R$).
3. O identificador ou código da transação se visível (por exemplo ID de transação, ID End-To-End, Autenticação, Controle, Protocolo).
4. O nome do recebedor/beneficiário/destinatário (por exemplo "TURMALINA", "TurmalinaPay", "Turmalina SecLedger", ou qualquer outro recebedor oficial).
5. O status geral da transação ("completed", "scheduled", "failed", ou "unknown").${pendingHint}

Traga uma resposta estritamente formatada no seguinte esquema JSON:
{
  "isValidPixReceipt": boolean,
  "amount": number,
  "txId": string,
  "timestamp": string,
  "receiver": string,
  "status": "completed" | "scheduled" | "failed" | "unknown",
  "reason": string
}
Nenhum outro text explicativo deve ser retornado do lado de fora do JSON.`;

      // Query Gemini-3.5-flash (which is perfect for multimodal/ocr text extraction tasks)
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image,
            }
          },
          { text: promptString }
        ],
        config: {
          responseMimeType: "application/json"
        }
      });

      const resultText = response.text || "";
      let parsedResult;
      
      try {
        parsedResult = JSON.parse(resultText.trim());
      } catch (err) {
        console.error("Erro decodificando retorno JSON do Gemini:", resultText, err);
        return res.status(500).json({
          error: "Não foi possível estruturar as informações lidas do comprovante. Tente novamente.",
          details: resultText
        });
      }

      return res.json(parsedResult);

    } catch (error: any) {
      console.error("Erro no processamento do comprovante via Gemini:", error);
      return res.status(500).json({
        error: error?.message || "Erro interno ao processar o comprovante de PIX."
      });
    }
  });

  // Vite development or production routing
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // PORT bindings MUST always be 3000 to be route-compatible under ingress proxy
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running at http://localhost:${PORT}`);
  });
}

startServer();
