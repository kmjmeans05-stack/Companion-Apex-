import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import dotenv from "dotenv";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import db from "./db.js";
import fs from "fs";
import os from "os";
import { execFileSync } from "child_process";
import archiver from "archiver";
import { generateTraits, validateTraits } from "./src/services/traitGenerator.js";

dotenv.config({ override: true });

let __filename = "";
let __dirname = process.cwd();

try {
  if (typeof import.meta !== "undefined" && import.meta && import.meta.url) {
    __filename = fileURLToPath(import.meta.url);
  }
} catch (e) {
  // Silent fallback for ESM
}

if (!__filename) {
  try {
    if (typeof __filename !== "undefined" && __filename) {
      __filename = __filename;
    }
  } catch (e) {}
}

if (__filename) {
  try {
    __dirname = path.dirname(__filename);
  } catch (e) {}
}

// Ensure paths are always clean strings and resolve correctly whether running source or compiled build
const getRootPath = (relativePath: string): string => {
  const baseDir = (__dirname && typeof __dirname === "string" && __dirname.endsWith("dist"))
    ? path.dirname(__dirname) 
    : (__dirname || process.cwd() || "");
  return path.join(baseDir, relativePath || "");
};

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string) {
  const [salt, hash] = storedHash.split(':');
  const verifyHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === verifyHash;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  const getAi = () => {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    const isCustomKey = apiKey.startsWith("AIza") || apiKey.startsWith("AQ");
    return new GoogleGenAI({ 
      apiKey,
      httpOptions: isCustomKey ? undefined : { headers: { 'User-Agent': 'aistudio-build' } }
    });
  };

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/verify-key", async (req, res) => {
    const key = (process.env.GEMINI_API_KEY || "").trim();
    if (!key) {
      return res.json({ status: "error", message: "API Key missing" });
    }
    try {
      getAi();
      res.json({ status: "success", message: "Apex Nexus Connected" });
    } catch (e: any) {
      res.json({ status: "error", message: e.message });
    }
  });

  // Auth routes
  app.post("/api/auth/register", (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Username and password required" });
    
    try {
      const stmt = db.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)");
      const result = stmt.run(username, hashPassword(password));
      const token = jwt.sign({ userId: result.lastInsertRowid, username }, JWT_SECRET);
      res.json({ token, user: { id: result.lastInsertRowid, username } });
    } catch (err: any) {
      if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        res.status(400).json({ error: "Username already exists" });
      } else {
        res.status(500).json({ error: "Database error" });
      }
    }
  });

  app.post("/api/auth/login", (req, res) => {
    const { username, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as any;
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET);
    res.json({ token, user: { id: user.id, username: user.username } });
  });

  const authenticate = (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "No token provided" });
    const token = authHeader.split(' ')[1];
    try {
      req.user = jwt.verify(token, JWT_SECRET);
      next();
    } catch (err) {
      res.status(401).json({ error: "Invalid token" });
    }
  };

  app.get("/api/auth/me", authenticate, (req: any, res: any) => {
    res.json({ user: req.user });
  });

  // Gemini Proxy Endpoint - Ensures Tier 3 API Key is used from server environment
  app.post("/api/gemini/:function", async (req, res) => {
    const { function: targetFunction } = req.params;
    const args = req.body;

    try {
      // Direct import of the server-side logic module
      const geminiService = await import("./src/services/geminiLogic.js");
      
      if (
        !Object.prototype.hasOwnProperty.call(geminiService, targetFunction) ||
        typeof (geminiService as any)[targetFunction] !== 'function'
      ) {
        return res.status(400).json({ error: `Function '${targetFunction}' not found in Gemini service.` });
      }

      const result = await (geminiService as any)[targetFunction](...Object.values(args));
      res.json(result);
    } catch (error: any) {
      const errorMsgStr = error?.message || '';
      const isRateLimit = error?.status === 429 || errorMsgStr.includes('429') || errorMsgStr.includes('RESOURCE_EXHAUSTED');
      
      let cleanErrorMessage = errorMsgStr || "Gemini service execution failed";
      
      // Parse messy nested JSON string errors from GenAI SDK if present
      if (cleanErrorMessage.includes("API_KEY_INVALID") || cleanErrorMessage.includes("API key not valid")) {
        cleanErrorMessage = "Your Gemini API Key is invalid or missing. Please update it in the AI Studio Settings menu.";
      }

      if (!isRateLimit) {
        console.error(`Gemini proxy error (${targetFunction}):`, cleanErrorMessage);
      }
      res.status(error.status || 500).json({ 
        error: cleanErrorMessage,
        details: error.error || error
      });
    }
  });

  // Profile routes
  app.post("/api/profiles", authenticate, (req: any, res: any) => {
    const { name, data, profileId } = req.body;
    
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: "Profile name is required and must be a valid string." });
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return res.status(400).json({ error: "Profile data must be a valid JSON object." });
    }

    // Basic schema validation for data
    const requiredFields = ['name', 'age', 'role', 'mbti'];
    for (const field of requiredFields) {
      if (!(field in data)) {
        return res.status(400).json({ error: `Profile data is missing required field: ${field}` });
      }
    }

    if (profileId) {
      // Update existing profile
      const stmt = db.prepare("UPDATE profiles SET name = ?, data = ? WHERE id = ? AND user_id = ?");
      const result = stmt.run(name, JSON.stringify(data), profileId, req.user.userId);
      
      if (result.changes === 0) {
        return res.status(404).json({ error: "Profile not found or unauthorized" });
      }
      
      // Get current max version
      const versionStmt = db.prepare("SELECT MAX(version_number) as max_version FROM profile_versions WHERE profile_id = ?");
      const { max_version } = versionStmt.get(profileId) as any;
      const nextVersion = (max_version || 0) + 1;
      
      // Insert new version
      const insertVersionStmt = db.prepare("INSERT INTO profile_versions (profile_id, version_number, data) VALUES (?, ?, ?)");
      insertVersionStmt.run(profileId, nextVersion, JSON.stringify(data));
      
      res.json({ id: profileId, name, data, version: nextVersion });
    } else {
      // Create new profile
      const stmt = db.prepare("INSERT INTO profiles (user_id, name, data) VALUES (?, ?, ?)");
      const result = stmt.run(req.user.userId, name, JSON.stringify(data));
      const newId = result.lastInsertRowid;
      
      // Insert first version
      const insertVersionStmt = db.prepare("INSERT INTO profile_versions (profile_id, version_number, data) VALUES (?, ?, ?)");
      insertVersionStmt.run(newId, 1, JSON.stringify(data));
      
      res.json({ id: newId, name, data, version: 1 });
    }
  });

  app.get("/api/profiles", authenticate, (req: any, res: any) => {
    const profiles = db.prepare("SELECT * FROM profiles WHERE user_id = ? ORDER BY created_at DESC").all(req.user.userId) as any[];
    res.json(profiles.map(p => {
      let parsedData = {};
      try {
        parsedData = JSON.parse(p.data);
      } catch (e) {
        console.error("Failed to parse profile data from DB:", e);
      }
      return { ...p, data: parsedData };
    }));
  });

  app.get("/api/profiles/:id/versions", authenticate, (req: any, res: any) => {
    const profileId = req.params.id;
    // Verify ownership
    const profile = db.prepare("SELECT * FROM profiles WHERE id = ? AND user_id = ?").get(profileId, req.user.userId);
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    
    const versions = db.prepare("SELECT * FROM profile_versions WHERE profile_id = ? ORDER BY version_number ASC").all(profileId) as any[];
    res.json(versions.map(v => {
      let parsedData = {};
      try {
        parsedData = JSON.parse(v.data);
      } catch (e) {
        console.error("Failed to parse version data from DB:", e);
      }
      return { ...v, data: parsedData };
    }));
  });

  app.post("/api/profiles/:id/rollback", authenticate, (req: any, res: any) => {
    const profileId = req.params.id;
    const { versionNumber } = req.body;

    if (!versionNumber || typeof versionNumber !== 'number') {
      return res.status(400).json({ error: "Valid versionNumber is required" });
    }

    // Verify ownership
    const profile = db.prepare("SELECT * FROM profiles WHERE id = ? AND user_id = ?").get(profileId, req.user.userId);
    if (!profile) return res.status(404).json({ error: "Profile not found or unauthorized" });

    // Get the specific version
    const version = db.prepare("SELECT * FROM profile_versions WHERE profile_id = ? AND version_number = ?").get(profileId, versionNumber) as any;
    if (!version) return res.status(404).json({ error: "Version not found" });

    // Update the main profile with the data from the version
    const stmt = db.prepare("UPDATE profiles SET data = ? WHERE id = ? AND user_id = ?");
    const result = stmt.run(version.data, profileId, req.user.userId);

    if (result.changes === 0) {
      return res.status(500).json({ error: "Failed to rollback profile" });
    }

    // Optionally, create a new version representing the rollback state
    const versionStmt = db.prepare("SELECT MAX(version_number) as max_version FROM profile_versions WHERE profile_id = ?");
    const { max_version } = versionStmt.get(profileId) as any;
    const nextVersion = (max_version || 0) + 1;
    
    const insertVersionStmt = db.prepare("INSERT INTO profile_versions (profile_id, version_number, data) VALUES (?, ?, ?)");
    insertVersionStmt.run(profileId, nextVersion, version.data);

    let parsedData = {};
    try {
      parsedData = JSON.parse(version.data);
    } catch (e) {
      console.error("Failed to parse version data from DB during rollback:", e);
    }
    res.json({ success: true, message: "Profile rolled back successfully", newVersion: nextVersion, data: parsedData });
  });

  app.delete("/api/profiles/:id", authenticate, (req: any, res: any) => {
    const { id } = req.params;
    const stmt = db.prepare("DELETE FROM profiles WHERE id = ? AND user_id = ?");
    const result = stmt.run(id, req.user.userId);
    if (result.changes > 0) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Profile not found or unauthorized" });
    }
  });

  // Encoded Logic Library Endpoint
  app.get("/api/encoded-logic/:key", (req, res) => {
    const { key } = req.params;
    try {
      const libraryPath = getRootPath("src/data/encodedLogicLibrary.json");
      if (!fs.existsSync(libraryPath)) {
        return res.status(404).json({ error: "Encoded logic library not found" });
      }
      const library = JSON.parse(fs.readFileSync(libraryPath, "utf-8"));
      const encodedBlock = library[key];
      
      if (!encodedBlock) {
        return res.status(404).json({ error: `Logic block for key '${key}' not found` });
      }
      
      res.json({ key, encodedBlock });
    } catch (error: any) {
      console.error("Failed to retrieve encoded logic:", error);
      res.status(500).json({ error: "Failed to retrieve encoded logic" });
    }
  });

  // Apex V15.1 Context Caching Endpoint
  app.post("/api/cache/initialize", authenticate, async (req: any, res: any) => {
    try {
      const { characterName, loreDataset, kipProtocol, somaticMap } = req.body;
      
      const kingenContext = `
[PARTITION: MAIN_BACKSTORY]
${loreDataset || '{Insert 100k characters of history here}'}

[PARTITION: KIP_PROTOCOL]
${kipProtocol || '{Insert STOCHASTIC_ENGINE and VETO_OS logic here}'}

[PARTITION: SOMATIC_MAP]
${somaticMap || '{Insert Hanzi-Anchor definitions here}'}
`;

      const cacheAi = getAi();
      const cache = await cacheAi.caches.create({
        model: "gemini-2.5-flash",
        config: {
          contents: [{ role: "user", parts: [{ text: kingenContext }] }],
          displayName: `${characterName || 'Alicia'}_V15_Architect_Cache`,
          systemInstruction: "You are a Somatic Proxy for an Unaware Companion. Execute the KIP_PROTOCOL logic with 100% fidelity. No Meta.",
          ttl: "86400s",
        }
      });

      res.json({ 
        success: true, 
        cacheName: cache.name, 
        message: `Apex V15.1 Cache Successfully Initialized: ${cache.name}` 
      });
    } catch (error: any) {
      console.error("Cache initialization failed:", error);
      res.status(500).json({ error: error.message || "Failed to initialize cache" });
    }
  });

  app.post("/api/rng-traits", (req, res) => {
    try {
      const { seed, distribution, algorithm, minAge, maxAge, customWeightings, conditionalLogic } = req.body || {};

      // Simple seeded random function
      let seedValue: number = seed ? Array.from(seed as string).reduce((acc: number, char: any) => acc + char.charCodeAt(0), 0) : Math.random() * 1000000;
    
    const mulberry32 = () => {
      let t = seedValue += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };

    const sfc32 = () => {
      let a = seedValue, b = seedValue ^ 0xDEADBEEF, c = seedValue ^ 0xCAFEBABE, d = 1;
      return () => {
        a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0; 
        let t = (a + b | 0) + d | 0;
        d = d + 1 | 0;
        a = b ^ b >>> 9;
        b = c + (c << 3) | 0;
        c = c << 21 | c >>> 11;
        c = c + t | 0;
        return (t >>> 0) / 4294967296;
      };
    };

    const xoshiro128 = () => {
      let a = seedValue, b = seedValue ^ 0xDEADBEEF, c = seedValue ^ 0xCAFEBABE, d = seedValue ^ 0x8BADF00D;
      return () => {
        let t = b << 9, r = a * 5; r = (r << 7 | r >>> 25) * 9;
        c ^= a; d ^= b;
        b ^= c; a ^= d; c ^= t;
        d = d << 11 | d >>> 21;
        return (r >>> 0) / 4294967296;
      };
    };

    let baseRandom = mulberry32;
    if (algorithm === 'sfc32' || algorithm === 'xoroshiro128plusplus') {
      baseRandom = sfc32();
    } else if (algorithm === 'xoshiro128') {
      baseRandom = xoshiro128();
    }

    const normalRandom = () => {
      let u = 0, v = 0;
      while(u === 0) u = baseRandom();
      while(v === 0) v = baseRandom();
      let num = Math.sqrt( -2.0 * Math.log( u ) ) * Math.cos( 2.0 * Math.PI * v );
      num = num / 10.0 + 0.5; // Translate to 0 -> 1
      if (num > 1 || num < 0) return normalRandom(); // resample between 0 and 1
      return num;
    };

    const getRand = distribution === 'normal' ? normalRandom : baseRandom;

    const getWeightedRandom = (items: any[], weights: number[]) => {
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      let random = getRand() * totalWeight;
      for (let i = 0; i < items.length; i++) {
        if (random < weights[i]) return items[i];
        random -= weights[i];
      }
      return items[items.length - 1];
    };

    const { MBTI_TYPES, INSTINCTS, ALIGNMENTS, generateRandomEnneagram, getRandomElement } = 
      {
        MBTI_TYPES: ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'],
        INSTINCTS: ['sx/sp', 'sp/sx', 'so/sx', 'sx/so', 'sp/so', 'so/sp'],
        ALIGNMENTS: ['Lawful Good', 'Neutral Good', 'Chaotic Good', 'Lawful Neutral', 'True Neutral', 'Chaotic Neutral', 'Lawful Evil', 'Neutral Evil', 'Chaotic Evil'],
        getRandomElement: (array: any[]) => array[Math.floor(getRand() * array.length)],
        generateRandomEnneagram: () => {
          const types = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
          const wings = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9'];
          const t1 = types[Math.floor(getRand() * types.length)];
          const t2 = types[Math.floor(getRand() * types.length)];
          const t3 = types[Math.floor(getRand() * types.length)];
          return `${t1}${wings[Math.floor(getRand() * wings.length)]}-${t2}${wings[Math.floor(getRand() * wings.length)]}-${t3}${wings[Math.floor(getRand() * wings.length)]}`;
        }
      };

    const NAMES = ["Kaelen", "Vesper", "Nyx", "Silas", "Rowan", "Elara", "Jace", "Lyra", "Caelum", "Nova"];
    const LOCATIONS = ["Neo-Kyoto, Sector 4", "Spokane, Washington", "Underground Bunker 7", "High-Orbit Station Alpha", "Abandoned Subway Terminal"];
    const ROLES = ["Data Smuggler", "Trauma Surgeon", "Rogue Archivist", "Bounty Hunter", "Black Market Botanist"];
    const ARCHETYPES = [
      "Relentlessly Pragmatic Survivor", 
      "Quietly Observant Scholar", 
      "Fiercely Loyal Guardian", 
      "Playfully Mischievous Rogue", 
      "Coldly Calculating Tactician",
      "Deeply Empathetic Healer",
      "Chaotically Brilliant Inventor",
      "Yandere",
      "Mage",
      "Assassin",
      "Leader",
      "Introvert"
    ];
    const MOTIVATIONS = [
      "To find absolute permanence in relationships.",
      "To dismantle the systems of control.",
      "To protect the few remaining innocent souls.",
      "To achieve perfect somatic and cognitive synchronization.",
      "To erase their own traumatic history."
    ];
    const FEARS = [
      "Being unworthy of love and powerless.",
      "Total loss of autonomy and physical control.",
      "Betrayal by the one person they trust.",
      "Becoming the monster they are running from.",
      "Sensory deprivation and isolation."
    ];
    const HOBBIES = [
      "Disassembling vintage cybernetics",
      "Cultivating bioluminescent flora",
      "Translating dead languages",
      "High-stakes underground poker",
      "Free-climbing urban ruins"
    ];
    const DISLIKES = [
      "Loud crowds, superficial small talk, inefficiency",
      "Unpredictable chaos, unearned authority",
      "Bright fluorescent lights, synthetic food",
      "People who break promises, physical confinement",
      "Overly optimistic platitudes"
    ];
    const QUIRKS = [
      "Taps fingers in prime number sequences when thinking",
      "Avoids eye contact when explaining complex topics",
      "Chews on the inside of their cheek when anxious",
      "Always sits facing the exit",
      "Subconsciously mirrors the breathing rate of the person they are talking to"
    ];
    const RELATIONSHIPS = [
      "Cautious but deeply loyal to a select few. Struggles with vulnerability.",
      "Aggressively protective. Uses acts of service instead of words.",
      "Distant and analytical. Treats emotions as variables to be managed.",
      "Intensely clingy but masks it with sarcasm and independence.",
      "Transactional. Believes every interaction has a hidden cost."
    ];
    const emojiPool = [
      '🧊', '🔥', '🌪️', '🌊', '🧱', '👁️‍🗨️', '🧪', '⚙️', '🛡️', '🥀', '🤝', '⚡', '🛑', '🎛️', '🤐', '🩸', 
      '🫀', '🧠', '🏃', '🐾', '🎭', '🕳️', '🙈', '🔇', '⚖️', '⛓️', '🗝️', '🕰️', '🧿', '🪞', '🕸️', '🦂', 
      '🦋', '🦇', '🐺', '🐍', '🍄', '🌑', '🌘', '☄️', '🌩️', '❄️', '💧', '💨', '🪨', '🪵',
      '🫁', '🫴', '📉', '📈', '🧲', '🪢', '🪦', '🪬', '🩻', '🪫', '🔋', '🔌', '📡', '🔭', '🔬'
    ];
    const emojiSuffixes = ['State', 'Core', 'Drive', 'Action', 'React', 'Void', 'Null', 'Pulse', 'Shift', 'Lock', 'Spike', 'Drop', 'Sync', 'Echo', 'Fade', 'Grip'];
    
    const generateEmojis = () => {
      const count = Math.floor(getRand() * 3) + 3; // 3 to 5 emojis
      const selected = [];
      for (let i = 0; i < count; i++) {
        const char1 = getRandomElement(emojiPool);
        const char2 = getRandomElement(emojiPool);
        selected.push(`${char1}${char2}_${getRandomElement(emojiSuffixes)}`);
      }
      return selected.join('|');
    };

    const min = minAge ? parseInt(minAge) : 18;
    const max = maxAge ? parseInt(maxAge) : 60;
    const age = Math.floor(getRand() * (max - min + 1) + min).toString();

    let mbti = getRandomElement(MBTI_TYPES);
    let enneagram = generateRandomEnneagram();
    let instinct = getRandomElement(INSTINCTS);
    let alignment = getRandomElement(ALIGNMENTS);
    let archetype1 = getRandomElement(ARCHETYPES);
    let archetype2 = getRandomElement(ARCHETYPES);
    let archetype3 = getRandomElement(ARCHETYPES);

    // Apply custom weightings if provided
    if (customWeightings) {
      try {
        const cw = JSON.parse(customWeightings);
        if (cw.MBTI) {
          const types = Object.keys(cw.MBTI);
          const weights = Object.values(cw.MBTI) as number[];
          if (types.length > 0 && types.length === weights.length) {
            mbti = getWeightedRandom(types, weights);
          }
        }
        if (cw.ARCHETYPE) {
          const types = Object.keys(cw.ARCHETYPE);
          const weights = Object.values(cw.ARCHETYPE) as number[];
          if (types.length > 0 && types.length === weights.length) {
            archetype1 = getWeightedRandom(types, weights);
            archetype2 = getWeightedRandom(types, weights);
            archetype3 = getWeightedRandom(types, weights);
          }
        }
      } catch (e) {
        console.error("Failed to parse custom weightings", e);
      }
    }

    // Apply conditional logic if provided
    if (conditionalLogic) {
      try {
        const lines = conditionalLogic.split('\n');
        for (const line of lines) {
          const match = line.match(/IF\s+(.+?)=(.+?)\s+THEN\s+(.+?)=(.+)/i);
          if (match) {
            const [_, condKey, condVal, targetKey, targetVal] = match;
            const cKey = (condKey || '').trim().toUpperCase();
            const cVal = (condVal || '').trim();
            const tKey = (targetKey || '').trim().toUpperCase();
            const tVal = (targetVal || '').trim();
            
            const conditionMet = 
              (cKey === 'MBTI' && mbti === cVal) ||
              (cKey === 'ARCHETYPE' && (archetype1 === cVal || archetype2 === cVal || archetype3 === cVal));

            if (conditionMet) {
              if (tKey === 'ENNEAGRAM') enneagram = tVal;
              if (tKey === 'ALIGNMENT') alignment = tVal;
              if (tKey === 'ARCHETYPE1') archetype1 = tVal;
              if (tKey === 'ARCHETYPE2') archetype2 = tVal;
              if (tKey === 'ARCHETYPE3') archetype3 = tVal;
            }
          }
        }
      } catch (e) {
        console.error("Failed to parse conditional logic", e);
      }
    }

    // Trait Correlation Engine (Logic Burger Core)
    const generateCorrelatedLogic = (a1: string, a2: string, a3: string) => {
      const archetypes = [a1, a2, a3].filter(Boolean).map(a => a.toLowerCase());
      let synergy = "Integrates diverse skills to adapt to unpredictable situations.";
      let friction = "Experiences internal conflict between competing desires, leading to moments of hesitation.";
      let synthesis = "Combines disparate approaches into a unique, highly specialized methodology.";

      if (archetypes.some(a => a.includes('scholar')) && archetypes.some(a => a.includes('mage'))) {
        synergy = "Communicates complex magical theory using precise, academic terminology.";
      } else if (archetypes.some(a => a.includes('healer')) && archetypes.some(a => a.includes('assassin'))) {
        synthesis = "Possesses a clinical, detached understanding of anatomy used for both mending and precise destruction.";
      } else if (archetypes.some(a => a.includes('introvert')) && archetypes.some(a => a.includes('leader'))) {
        friction = "Reluctant to take charge but acts with decisive, quiet authority when forced to.";
      } else if (archetypes.some(a => a.includes('yandere'))) {
        friction = "Struggles between a desire for absolute control and the fear of driving their obsession away.";
        synthesis = "Channels obsessive tendencies into hyper-vigilant protection and meticulous caretaking.";
      }

      return { synergy_logic: synergy, friction_logic: friction, synthesis_logic: synthesis };
    };

    const correlatedLogics = generateCorrelatedLogic(archetype1, archetype2, archetype3);

    // Generate traits using the new traitGenerator
    let generatedTraits: any[] = [];
    if (req.body.includeTraits) {
      const minTraits = req.body.minTraits || 3;
      const maxTraits = req.body.maxTraits || 7;
      const rarityBias = req.body.rarityBias || 'balanced';
      generatedTraits = generateTraits({seedStr: seed as string || seedValue.toString(), minTraits, maxTraits, archetypes: [archetype1, archetype2, archetype3], algorithm: algorithm as any || 'sfc32', rarityBias}).traits;
      const validation = validateTraits(generatedTraits);
      if (!validation.isValid) {
        console.warn("Generated traits validation failed:", validation.errors);
      }
    }

    res.json({
      name: getRandomElement(NAMES),
      age: age,
      location: getRandomElement(LOCATIONS),
      role: getRandomElement(ROLES),
      mbti: mbti,
      enneagram: enneagram,
      instinct: instinct,
      alignment: alignment,
      archetype1: archetype1,
      archetype2: archetype2,
      archetype3: archetype3,
      motivation: getRandomElement(MOTIVATIONS),
      fear: getRandomElement(FEARS),
      hobbies: getRandomElement(HOBBIES),
      dislikes: getRandomElement(DISLIKES),
      quirks: getRandomElement(QUIRKS),
      relationships: getRandomElement(RELATIONSHIPS),
      hyper_specific_emojis: generateEmojis(),
      generatedTraits: generatedTraits,
      ...correlatedLogics
    });
    } catch (error: any) {
      console.error("RNG traits generation failed:", error);
      res.status(500).json({ error: error.message || "Failed to generate traits" });
    }
  });

  // Framework Generator Endpoint
  app.post("/api/generate-framework", (req: any, res: any) => {
    try {
      // 1. Read configuration system (JSON)
      let config: any = {
        outputDirectory: '',
        fileNamingConventions: 'kebab-case', // default
        features: ['frontend', 'backend', 'database', 'architecture'], // Defaults
        templatesDir: './templates',
      };
      
      const configPath = getRootPath('generator-config.json');
      if (fs.existsSync(configPath)) {
        try {
          const fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
          config = { ...config, ...fileConfig };
        } catch(e) {
          console.error("Failed to parse generator-config.json", e);
        }
      }
      
      // Override with UI payload configs if provided
      const configOverride = req.body.config || {};
      config = { ...config, ...configOverride };

      const { frontend, backend, database, architecture, projectName, commitMessage, customTemplates } = req.body || {};
      const actualProjectName =
        String(projectName || 'my-project')
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '') || 'my-project';

      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'framework-'));
      const targetDir = path.join(tempDir, actualProjectName);
      fs.mkdirSync(targetDir, { recursive: true });

      const templatesBaseDir = config.templatesDir ? getRootPath(path.basename(String(config.templatesDir))) : '';

      // 2. Extend templates mechanism
      const processTemplate = (templateName: string, defaultContent: string, dir: string = targetDir, filename?: string) => {
        const safeTemplateKey = path.basename(templateName);
        let content = defaultContent;
        if (customTemplates && typeof customTemplates[safeTemplateKey] === 'string') {
          content = customTemplates[safeTemplateKey];
        } else if (templatesBaseDir && fs.existsSync(path.join(templatesBaseDir, safeTemplateKey))) {
          content = fs.readFileSync(path.join(templatesBaseDir, safeTemplateKey), 'utf8');
        }

        let finalFilename = path.basename(filename || safeTemplateKey);
        if (config.fileNamingConventions === 'snake_case') {
          finalFilename = finalFilename.replace(/-/g, '_');
        }

        content = content.replace(/{{projectName}}/g, actualProjectName);
        content = content.replace(/{{frontend}}/g, String(frontend || 'none'));
        content = content.replace(/{{backend}}/g, String(backend || 'none'));
        content = content.replace(/{{database}}/g, String(database || 'none'));
        content = content.replace(/{{architecture}}/g, String(architecture || 'monolith'));

        fs.writeFileSync(path.join(dir, finalFilename), content);
      };

      // Generate structure based on included features
      if (config.features.includes('frontend') && frontend !== 'none') {
        const feDir = path.join(targetDir, 'frontend');
        if (!fs.existsSync(feDir)) fs.mkdirSync(feDir);
        const defaultPkg = JSON.stringify({
          name: `{{projectName}}-frontend`,
          version: '1.0.0',
          description: `Frontend for {{projectName}} using {{frontend}}`
        }, null, 2);
        processTemplate('frontend-package.json', defaultPkg, feDir, 'package.json');
      }

      if (config.features.includes('backend') && backend !== 'none') {
        const beDir = path.join(targetDir, 'backend');
        if (!fs.existsSync(beDir)) fs.mkdirSync(beDir);
        const defaultPkg = JSON.stringify({
          name: `{{projectName}}-backend`,
          version: '1.0.0',
          description: `Backend for {{projectName}} using {{backend}}`
        }, null, 2);
        processTemplate('backend-package.json', defaultPkg, beDir, 'package.json');
      }

      // Readme template
      const defaultReadme = `# {{projectName}}\n\nGenerated with Universal Base Generator.\n\n- Frontend: {{frontend}}\n- Backend: {{backend}}\n- Database: {{database}}\n- Architecture: {{architecture}}\n`;
      processTemplate('README.md', defaultReadme, targetDir);

      // 3. Initialize Git and commit safely without shell interpolation
      try {
        const msg = String(commitMessage || 'Initial framework commit').slice(0, 200);
        execFileSync('git', ['init'], { cwd: targetDir });
        execFileSync('git', ['add', '.'], { cwd: targetDir });
        execFileSync('git', ['-c', 'user.name=Apex Forge', '-c', 'user.email=architect@example.com', 'commit', '-m', msg], { cwd: targetDir });
      } catch (gitErr) {
        console.error('Git init failed, continuing without git:', gitErr);
      }

      res.attachment(`${actualProjectName}.zip`);
      const archive = archiver('zip', { zlib: { level: 9 } });

      archive.on('error', (err) => {
        console.error('Framework archive stream error:', err);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Failed to stream framework zip' });
        } else {
          res.end();
        }
      });

      res.on('close', () => {
        setTimeout(() => {
          fs.rmSync(tempDir, { recursive: true, force: true });
        }, 500);
      });

      archive.pipe(res);
      archive.directory(targetDir, actualProjectName);
      archive.finalize();
    } catch (error) {
      console.error("Framework generation error:", error);
      res.status(500).json({ error: "Failed to generate framework" });
    }
  });

  // Clean GitHub-ready project source archive exporter
  app.get("/api/export-project-zip", (_req, res) => {
    try {
      const rootDir = getRootPath("");
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="kingen-apex-forge-source.zip"');

      const archive = archiver("zip", { zlib: { level: 9 } });
      archive.on("error", (err) => {
        console.error("Project ZIP archive error:", err);
        if (!res.headersSent) {
          res.status(500).json({ error: "Failed to build project source archive" });
        } else {
          res.end();
        }
      });

      archive.pipe(res);

      const excludedDirs = new Set(["node_modules", "dist", ".git", ".aistudio", "coverage"]);
      const addDirRecursive = (currentDir: string, relativePrefix: string) => {
        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of entries) {
          const name = entry.name;
          if (entry.isDirectory()) {
            if (excludedDirs.has(name)) continue;
            addDirRecursive(
              path.join(currentDir, name),
              relativePrefix ? `${relativePrefix}/${name}` : name
            );
          } else if (entry.isFile()) {
            if (
              name === ".env" ||
              (name.startsWith(".env.") && name !== ".env.example") ||
              name === "bun.lock" ||
              name.endsWith(".sqlite") ||
              name.includes(".sqlite-") ||
              name.endsWith(".db") ||
              name.includes(".db-") ||
              name.endsWith(".log") ||
              name === ".DS_Store"
            ) {
              continue;
            }
            const fullPath = path.join(currentDir, name);
            const zipEntryPath = relativePrefix ? `${relativePrefix}/${name}` : name;
            archive.file(fullPath, { name: zipEntryPath });
          }
        }
      };

      addDirRecursive(rootDir, "");
      archive.finalize();
    } catch (error) {
      console.error("Project source export error:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to export project files" });
      }
    }
  });

  // Serve compiled static bundle when available to avoid dev-mode HTTP module bursts
  // hitting preview proxy rate limits; fall back to Vite middleware when dist is absent.
  const distPath = getRootPath("dist");
  const distIndexPath = path.join(distPath, "index.html");
  const useBuiltStatic =
    process.env.USE_VITE_DEV_MIDDLEWARE !== "true" &&
    fs.existsSync(distIndexPath);

  if (!useBuiltStatic && process.env.NODE_ENV !== "production") {
    app.use((req, res, next) => {
      if (req.url.includes('/node_modules/.vite/deps/') && req.url.includes('v=')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
      next();
    });
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      "/assets",
      express.static(path.join(distPath, "assets"), {
        maxAge: "1y",
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(distIndexPath);
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
