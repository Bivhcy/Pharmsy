import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Increase payload limit for base64 prescription images
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Lazy/Safe Google GenAI Client with support for server env or client-provided key
const clientCache = new Map<string, GoogleGenAI>();

function getGenAI(customKey?: string): GoogleGenAI | null {
  const apiKey = customKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!clientCache.has(apiKey)) {
    clientCache.set(
      apiKey,
      new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      })
    );
  }
  return clientCache.get(apiKey) || null;
}

// ---------------------------------------------------------------
// 1. Health & Status
// ---------------------------------------------------------------
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    appName: "PharmAccount AI Pharmacy Management",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/gemini/status", (req, res) => {
  const clientKey = req.headers["x-gemini-api-key"] as string;
  const hasKey = Boolean(clientKey || process.env.GEMINI_API_KEY);
  res.json({
    active: hasKey,
    hasServerKey: Boolean(process.env.GEMINI_API_KEY),
    model: "gemini-3.8-flash",
    features: [
      "Voice & Natural Language Invoice Parsing",
      "Prescription Image OCR & Inventory Matching",
      "Supplier Purchase Order Generation",
      "Drug Alternatives & Interaction Checker",
    ],
  });
});

// Endpoint to validate a custom user API Key
app.post("/api/gemini/validate-key", async (req, res) => {
  try {
    const key = (req.headers["x-gemini-api-key"] as string) || req.body?.apiKey || process.env.GEMINI_API_KEY;
    const selectedModel = (req.headers["x-gemini-model"] as string) || req.body?.model || "gemini-3.8-flash";

    if (!key || typeof key !== "string" || key.trim().length < 10) {
      return res.status(400).json({
        success: false,
        error: "الرجاء إدخال مفتاح API صحيح من Google AI Studio (يبدأ عادةً بـ AQ. أو AIza...).",
      });
    }

    const ai = getGenAI(key.trim());
    if (!ai) {
      return res.status(400).json({ success: false, error: "تعذر إنشاء اتصال بالمفتاح المقدم." });
    }

    let response;
    let modelUsed = selectedModel;
    try {
      response = await ai.models.generateContent({
        model: selectedModel,
        contents: "مرحباً، تحقق من صحة اتصال تطبيق PharmAccount لإدارة الصيدليات بالذكاء الاصطناعي.",
      });
    } catch (modelErr: any) {
      // Auto-fallback if the specified model is deprecated/unknown
      if (selectedModel !== "gemini-flash-latest") {
        response = await ai.models.generateContent({
          model: "gemini-flash-latest",
          contents: "مرحباً، تحقق من صحة اتصال تطبيق PharmAccount لإدارة الصيدليات بالذكاء الاصطناعي.",
        });
        modelUsed = "gemini-flash-latest";
      } else {
        throw modelErr;
      }
    }

    return res.json({
      success: true,
      message: `تم التحقق بنجاح من صلاحية المفتاح والاتصال بنموذج (${modelUsed})!`,
      reply: response.text?.slice(0, 100) || "الاتصال ناجح ومستقر.",
      modelUsed,
    });
  } catch (error: any) {
    console.error("Gemini validate-key error:", error);
    return res.status(400).json({
      success: false,
      error: error.message || "المفتاح غير صالح أو الحساب لا يملك صلاحية الوصول إلى Google AI Studio.",
    });
  }
});

// ---------------------------------------------------------------
// 2. Natural Language to Invoice / Order Parser
// ---------------------------------------------------------------
app.post("/api/gemini/parse-order", async (req, res) => {
  try {
    const { prompt, productsCatalog, customersList, suppliersList, orderType } = req.body;
    const clientKey = (req.headers["x-gemini-api-key"] as string) || req.body?.apiKey;
    const selectedModel = (req.headers["x-gemini-model"] as string) || req.body?.model || "gemini-3.8-flash";

    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ error: "الرجاء كتابة أو نطق تفاصيل الفاتورة أو الأمر المطلوب." });
    }

    const ai = getGenAI(clientKey);
    if (!ai) {
      return res.status(503).json({
        error: "مفتاح Google Gemini غير مهيأ. يرجى إدخال مفتاحك من إعدادات الذكاء الاصطناعي أو تهيئة GEMINI_API_KEY.",
      });
    }

    const catalogSnippet = Array.isArray(productsCatalog)
      ? productsCatalog
          .slice(0, 150)
          .map(
            (p: any) =>
              `ID: ${p.id} | اسم: ${p.tradeName} | علمي: ${p.scientificName || ""} | سعر_بيع: ${p.salePrice} | سعر_شراء: ${p.costPrice} | باركود: ${p.barcode || ""} | رصيد: ${p.stockQuantity ?? "متوفر"} | شائع: ${p.commonNames || ""}`
          )
          .join("\n")
      : "";

    const customersSnippet = Array.isArray(customersList)
      ? customersList.map((c: any) => `ID: ${c.id} | اسم: ${c.name} | هاتف: ${c.phone}`).join("\n")
      : "";

    const suppliersSnippet = Array.isArray(suppliersList)
      ? suppliersList.map((s: any) => `ID: ${s.id} | اسم: ${s.name}`).join("\n")
      : "";

    const systemInstruction = `أنت مساعد ذكي فائق الدقة متخصص في إدارة الصيدليات والمحاسبة باللغة العربية لنظام PharmAccount.
مهمتك: تحليل النص أو الأمر الصوتي الوارد من الصيدلي/الكاشير واستخراج بنود الفاتورة أو أمر الشراء ومطابقتها مع قائمة أصناف الصيدلية وقائمة العملاء/الموردين المرفقة بدقة.

قواعد المطابقة المهمة:
1. نوع الفاتورة: إذا ذكر بيع أو عميل أو مريض حدد "sales"، إذا ذكر شراء أو مورد أو طلبية حدد "purchase". إذا تم تحديد نوع مسبق (${orderType || "تلقائي"}) التزم به ما لم يخالف النص صراحة.
2. مطابقة الأصناف: طابق أسماء الأدوية المطلوبة مع قائمة الأصناف المتاحة (بالاسم التجاري، العلمي، أو الشائع مثل "ابوقرن" أو "حق الاضراس" أو "بنادول"). اختر أدق معرف صنف (productId). إذا لم تجد الدواء في القائمة، اكتب اسمه المقروء وضعه في البنود مع productId فارغ أو مقترح.
3. الكميات والأسعار: استخرج الكميات بدقة (مثلاً: 2 علبة، شريطين، علبة واحدة). استخدم سعر البيع salePrice للمبيعات وسعر الشراء costPrice للمشتريات كقيمة افتراضية، أو السعر المذكور في النص إن وجد.
4. الخصم وطريقة الدفع: استخرج الخصم (نسبة % أو مبلغ ثابت) وطريقة الدفع (كاش/نقدي "cash"، بطاقة/شبكة "card"، آجل/ذمم "credit").
5. العملاء والموردين: طابق اسم العميل مع قائمة العملاء أو المورد مع قائمة الموردين، وإذا لم تجد تطابقاً دقيقاً ضع الاسم كنص أو استخدم العميل النقدي الافتراضي.
6. النصائح والتحذيرات: اذكر أي ملاحظات هامة، تفاعلات محتملة، أو تنبيه بنقص دواء.`;

    const response = await ai.models.generateContent({
      model: selectedModel,
      contents: `قائمة المنتجات المتوفرة في الصيدلية:
${catalogSnippet}

قائمة العملاء المسجلين:
${customersSnippet}

قائمة الموردين المسجلين:
${suppliersSnippet}

نص طلب الصيدلي:
"${prompt}"

قم بتحليل الطلب واستخراج البيانات بتنسيق JSON حصرياً.`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            orderType: {
              type: Type.STRING,
              description: "نوع الأمر: sales (فاتورة بيع) أو purchase (فاتورة/أمر شراء)",
            },
            partyName: {
              type: Type.STRING,
              description: "اسم العميل أو المورد المستخرج",
            },
            partyId: {
              type: Type.STRING,
              description: "معرف العميل أو المورد المطابق من القائمة، إن وجد",
            },
            paymentMethod: {
              type: Type.STRING,
              description: "طريقة الدفع: cash أو card أو credit",
            },
            invoiceType: {
              type: Type.STRING,
              description: "نوع الفاتورة: cash أو credit",
            },
            discountAmount: {
              type: Type.NUMBER,
              description: "إجمالي قيمة الخصم المالي المطبق إن وجد",
            },
            discountPercentage: {
              type: Type.NUMBER,
              description: "نسبة الخصم المئوية إن ذكرت",
            },
            notes: {
              type: Type.STRING,
              description: "ملاحظات وتوجيهات مستخرجة من النص",
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: {
                    type: Type.STRING,
                    description: "معرف الصنف المطابق من قائمة المنتجات المرفقة",
                  },
                  matchedProductName: {
                    type: Type.STRING,
                    description: "اسم الدواء المطابق من النظام",
                  },
                  requestedName: {
                    type: Type.STRING,
                    description: "اسم الدواء كما ذكره المستخدم بالضبط",
                  },
                  quantity: {
                    type: Type.NUMBER,
                    description: "الكمية المطلوبة (أرقام)",
                  },
                  unit: {
                    type: Type.STRING,
                    description: "الوحدة (علبة، شريط، الخ)",
                  },
                  unitPrice: {
                    type: Type.NUMBER,
                    description: "سعر الوحدة الافتراضي أو المستخرج",
                  },
                  discount: {
                    type: Type.NUMBER,
                    description: "قيمة الخصم للبند",
                  },
                  total: {
                    type: Type.NUMBER,
                    description: "إجمالي سعر البند بعد الخصم",
                  },
                  matchConfidence: {
                    type: Type.STRING,
                    description: "high, medium, low, or not_found",
                  },
                },
                required: ["requestedName", "quantity", "unitPrice", "total"],
              },
            },
            summaryMessage: {
              type: Type.STRING,
              description: "ملخص لطيف وقصير لما تم تجهيزه ومطابقته باللغة العربية",
            },
            warnings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "أي تحذيرات تخص الجرعات أو الأصناف غير المتوفرة",
            },
          },
          required: ["orderType", "items", "summaryMessage"],
        },
      },
    });

    const text = response.text || "{}";
    const parsedData = JSON.parse(text);
    return res.json({ success: true, data: parsedData });
  } catch (error: any) {
    console.error("Gemini parse-order error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ أثناء معالجة الطلب بواسطة الذكاء الاصطناعي.",
    });
  }
});

// ---------------------------------------------------------------
// 3. Prescription & Supplier Invoice Image Scanner (Vision OCR)
// ---------------------------------------------------------------
app.post("/api/gemini/analyze-prescription", async (req, res) => {
  try {
    const { imageBase64, mimeType = "image/jpeg", productsCatalog } = req.body;
    const clientKey = (req.headers["x-gemini-api-key"] as string) || req.body?.apiKey;
    const selectedModel = (req.headers["x-gemini-model"] as string) || req.body?.model || "gemini-3.8-flash";

    if (!imageBase64) {
      return res.status(400).json({ error: "الرجاء إرسال صورة الروشتة أو الفاتورة لمعالجتها." });
    }

    const ai = getGenAI(clientKey);
    if (!ai) {
      return res.status(503).json({
        error: "مفتاح Google Gemini غير مهيأ. يرجى إدخال مفتاحك من إعدادات الذكاء الاصطناعي.",
      });
    }

    // Clean base64 string
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, "");

    const catalogSnippet = Array.isArray(productsCatalog)
      ? productsCatalog
          .slice(0, 150)
          .map(
            (p: any) =>
              `ID: ${p.id} | اسم: ${p.tradeName} | علمي: ${p.scientificName || ""} | سعر_بيع: ${p.salePrice} | باركود: ${p.barcode || ""}`
          )
          .join("\n")
      : "";

    const imagePart = {
      inlineData: {
        mimeType: mimeType || "image/jpeg",
        data: cleanBase64,
      },
    };

    const textPrompt = `أنت خبير صيدلي متمكن في قراءة خطوط الأطباء في الروشتات الطبية وتحليل فواتير الأدوية.
قم بقراءة الصورة المرفقة واستخراج جميع الأدوية المكتوبة، الجرعات، اسم المريض، اسم الطبيب/المورد، وطابقها مع قائمة أصناف الصيدلية المتاحة.

قائمة أصناف الصيدلية المتاحة للمطابقة:
${catalogSnippet}

المطلوب:
1. استخراج النصوص المقروءة بدقة.
2. التعرف على الأدوية المكتوبة حتى لو كان الخط صعباً أو غير واضح، وتخمين الدواء الأرجح صيدلانياً.
3. تحديد الكميات وطريقة الاستخدام (الجرعة).
4. مطابقة كل دواء مع معرّف الصنف المتاح في الصيدلية (productId).
5. كتابة إرشادات الاستخدام الموجهة للمريض باللغة العربية.`;

    const response = await ai.models.generateContent({
      model: selectedModel,
      contents: {
        parts: [imagePart, { text: textPrompt }],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentType: {
              type: Type.STRING,
              description: "نوع المستند: prescription (روشتة طبية) أو supplier_invoice (فاتورة مورد)",
            },
            patientOrPartyName: {
              type: Type.STRING,
              description: "اسم المريض أو العميل أو المورد إن وجد في الصورة",
            },
            doctorOrIssuer: {
              type: Type.STRING,
              description: "اسم الطبيب أو العيادة أو الجهة المصدرة",
            },
            extractedItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: {
                    type: Type.STRING,
                    description: "معرف الصنف المطابق من قائمة أصناف الصيدلية المرفقة إن وجد",
                  },
                  medicineNameOnImage: {
                    type: Type.STRING,
                    description: "اسم الدواء كما قرأته من الصورة",
                  },
                  matchedTradeName: {
                    type: Type.STRING,
                    description: "الاسم التجاري المطابق في الصيدلية",
                  },
                  dosageAndDirections: {
                    type: Type.STRING,
                    description: "طريقة الاستعمال والجرعة الموصوفة (مثلاً: قرص بعد الأكل كل 12 ساعة)",
                  },
                  quantity: {
                    type: Type.NUMBER,
                    description: "الكمية أو عدد العلب/الأشرطة الموصوفة (افتراضياً 1 إن لم تذكر)",
                  },
                  unitPrice: {
                    type: Type.NUMBER,
                    description: "سعر الوحدة المقدر",
                  },
                  total: {
                    type: Type.NUMBER,
                    description: "الإجمالي",
                  },
                },
                required: ["medicineNameOnImage", "quantity"],
              },
            },
            pharmacistNotes: {
              type: Type.STRING,
              description: "ملاحظات وتوجيهات الصيدلي حول الروشتة وتداخلات الأدوية",
            },
            rawExtractedText: {
              type: Type.STRING,
              description: "النص الخام المقروء من الصورة",
            },
          },
          required: ["documentType", "extractedItems", "pharmacistNotes"],
        },
      },
    });

    const text = response.text || "{}";
    const parsed = JSON.parse(text);
    return res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error("Gemini analyze-prescription error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ أثناء قراءة الصورة بواسطة الذكاء الاصطناعي.",
    });
  }
});

// ---------------------------------------------------------------
// 4. Alternatives & Drug Interactions Suggestion
// ---------------------------------------------------------------
app.post("/api/gemini/suggest-alternatives", async (req, res) => {
  try {
    const { drugName, scientificName, productsCatalog } = req.body;
    const clientKey = (req.headers["x-gemini-api-key"] as string) || req.body?.apiKey;
    const selectedModel = (req.headers["x-gemini-model"] as string) || req.body?.model || "gemini-3.8-flash";

    const ai = getGenAI(clientKey);
    if (!ai) {
      return res.status(503).json({
        error: "مفتاح Google Gemini غير مهيأ. يرجى إدخال مفتاحك من إعدادات الذكاء الاصطناعي.",
      });
    }

    const catalogSnippet = Array.isArray(productsCatalog)
      ? productsCatalog
          .slice(0, 150)
          .map(
            (p: any) =>
              `ID: ${p.id} | اسم: ${p.tradeName} | علمي: ${p.scientificName || ""} | سعر_بيع: ${p.salePrice} | رصيد: ${p.stockQuantity ?? "متوفر"}`
          )
          .join("\n")
      : "";

    const response = await ai.models.generateContent({
      model: selectedModel,
      contents: `أنت صيدلي استشاري. الدواء المطلوب هو: "${drugName}" (الاسم العلمي: "${scientificName || ""}").
من قائمة أصناف الصيدلية المتاحة التالية:
${catalogSnippet}

استخرج:
1. البدائل المتطابقة تماماً (Same Active Ingredient & Concentration) المتوفرة في الصيدلية.
2. البدائل العلاجية الشبيهة (Therapeutic Alternatives) في حال عدم توفر الدواء الأصلي.
3. نصائح وإرشادات صيدلانية للمريض.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            targetDrug: { type: Type.STRING },
            exactMatches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: { type: Type.STRING },
                  tradeName: { type: Type.STRING },
                  scientificName: { type: Type.STRING },
                  salePrice: { type: Type.NUMBER },
                  reason: { type: Type.STRING },
                },
                required: ["tradeName"],
              },
            },
            therapeuticAlternatives: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: { type: Type.STRING },
                  tradeName: { type: Type.STRING },
                  salePrice: { type: Type.NUMBER },
                  reason: { type: Type.STRING },
                },
                required: ["tradeName"],
              },
            },
            counselingTips: { type: Type.STRING },
          },
          required: ["targetDrug", "exactMatches", "counselingTips"],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    return res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error("Gemini suggest-alternatives error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ أثناء اقتراح البدائل.",
    });
  }
});

// ---------------------------------------------------------------
// 5. General Pharmacy AI Assistant Chat
// ---------------------------------------------------------------
app.post("/api/gemini/chat", async (req, res) => {
  try {
    const { message, history = [], pharmacyContext } = req.body;
    const clientKey = (req.headers["x-gemini-api-key"] as string) || req.body?.apiKey;
    const selectedModel = (req.headers["x-gemini-model"] as string) || req.body?.model || "gemini-3.8-flash";

    if (!message) {
      return res.status(400).json({ error: "الرسالة مطلوبة." });
    }

    const ai = getGenAI(clientKey);
    if (!ai) {
      return res.status(503).json({
        error: "مفتاح Google Gemini غير مهيأ. يرجى إدخال مفتاحك من إعدادات الذكاء الاصطناعي.",
      });
    }

    const systemInstruction = `أنت المساعد الصيدلي والمحاسبي الذكي لنظام PharmAccount.
تساعد الصيدلي والكاشير والمحاسب في:
- صياغة الفواتير وإجراء العمليات الحسابية والخصومات.
- الإجابة على الأسئلة الدوائية والجرعات والتداخلات الطبية.
- تنظيم طلبيات الأدوية ونواقص المخزون.
- تقديم نصائح واستشارات للمرضى بأسلوب مهني وواضح باللغة العربية.

سياق الصيدلية الحالي:
- إجمالي الأصناف: ${pharmacyContext?.totalProducts || 0}
- إجمالي العملاء: ${pharmacyContext?.totalCustomers || 0}
- إجمالي الموردين: ${pharmacyContext?.totalSuppliers || 0}
- اسم الصيدلية: صيدلية الشفاء التخصصية`;

    const response = await ai.models.generateContent({
      model: selectedModel,
      contents: message,
      config: {
        systemInstruction,
      },
    });

    return res.json({
      success: true,
      reply: response.text || "تمت معالجة الطلب بنجاح.",
    });
  } catch (error: any) {
    console.error("Gemini chat error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "حدث خطأ في محادثة المساعد الذكي.",
    });
  }
});

// ---------------------------------------------------------------
// Vite Middleware & SPA Static Fallback
// ---------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`PharmAccount Server with Gemini AI running on http://localhost:${PORT}`);
  });
}

startServer();
