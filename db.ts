import { WorkspaceData, SubUser, AuthSession, LogAktivitas, Barang, Transaction, Kasbon, BarangMasukLog } from "./types";

// Key constants for local database
const INDEX_OWNERS_KEY = "KASIR_AI_OWNERS";
const SESSION_KEY = "KASIR_AI_SESSION";

export interface OwnerRecord {
  namaPemilik: string;
  namaToko: string;
  email: string;
  password?: string; // encrypted or clear for local usage
  tanggalRegistrasi: string;
  nomorTelepon?: string;
}

// 1. Core retrieval helpers
export function getRegisteredOwners(): OwnerRecord[] {
  const data = localStorage.getItem(INDEX_OWNERS_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export function saveRegisteredOwners(owners: OwnerRecord[]) {
  localStorage.setItem(INDEX_OWNERS_KEY, JSON.stringify(owners));
}

export function getWorkspace(ownerEmail: string): WorkspaceData | null {
  const key = `KASIR_AI_WS_${ownerEmail?.toLowerCase()}`;
  const data = localStorage.getItem(key);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export function saveWorkspace(ownerEmail: string, data: WorkspaceData) {
  const key = `KASIR_AI_WS_${ownerEmail?.toLowerCase()}`;
  localStorage.setItem(key, JSON.stringify(data));
}

// 2. Auth Session Management
export function getActiveSession(): AuthSession | null {
  const data = localStorage.getItem(SESSION_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export function saveActiveSession(session: AuthSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearActiveSession() {
  localStorage.removeItem(SESSION_KEY);
}

// 3. User Authentication
export function loginUser(emailInput: string, passwordInput: string): { success: boolean; session?: AuthSession; error?: string } {
  const identifier = emailInput.trim().toLowerCase();
  const password = passwordInput;

  // Check if primary owner (either by email or username/namaPemilik)
  const owners = getRegisteredOwners();
  const owner = owners.find((o) => o.email.toLowerCase() === identifier || o.namaPemilik.toLowerCase() === identifier);

  if (owner && owner.password === password) {
    const session: AuthSession = {
      email: owner.email,
      nama: owner.namaPemilik,
      role: "PEMILIK",
      ownerEmail: owner.email,
    };
    saveActiveSession(session);
    // Add activity log
    logActivityToWorkspace(owner.email, owner.namaPemilik, `Login berhasil (PEMILIK)`);
    return { success: true, session };
  }

  // Check sub-users across all workspaces
  for (const o of owners) {
    const ws = getWorkspace(o.email);
    if (ws && ws.subUsers) {
      const foundSub = ws.subUsers.find((s) => (s.email.toLowerCase() === identifier || s.nama.toLowerCase() === identifier) && s.password === password);
      if (foundSub) {
        const session: AuthSession = {
          email: foundSub.email,
          nama: foundSub.nama,
          role: foundSub.role,
          ownerEmail: o.email, // points to parent workspace owner
        };
        saveActiveSession(session);
        // Add activity log
        logActivityToWorkspace(o.email, foundSub.nama, `Login berhasil (${foundSub.role})`);
        return { success: true, session };
      }
    }
  }

  return { success: false, error: "Email/Username atau Password salah!" };
}

// Register Primary Owner and setting up Workspace
export function registerUser(username: string, emailInput: string, passwordInput: string, nomorTelepon: string): { success: boolean; session?: AuthSession; error?: string } {
  const email = emailInput.trim().toLowerCase();
  const usernameClean = username.trim();
  const phoneClean = nomorTelepon.trim();
  const owners = getRegisteredOwners();

  // Prevent duplicates by email or username
  const isDuplicateEmail = owners.some((o) => o.email.toLowerCase() === email);
  if (isDuplicateEmail) {
    return { success: false, error: "Email sudah terdaftar!" };
  }

  const isDuplicateUsername = owners.some((o) => o.namaPemilik.toLowerCase() === usernameClean.toLowerCase());
  if (isDuplicateUsername) {
    return { success: false, error: "Username sudah digunakan!" };
  }

  // Check subusers duplicate
  for (const o of owners) {
    const ws = getWorkspace(o.email);
    if (ws && ws.subUsers && ws.subUsers.some((sub) => sub.email.toLowerCase() === email || sub.nama.toLowerCase() === usernameClean.toLowerCase())) {
      return { success: false, error: "Email atau Username sudah digunakan!" };
    }
  }

  const generatedShopName = `Warung ${usernameClean}`;

  const newOwner: OwnerRecord = {
    namaPemilik: usernameClean,
    namaToko: generatedShopName,
    email,
    password: passwordInput,
    tanggalRegistrasi: new Date().toISOString(),
    nomorTelepon: phoneClean
  };

  owners.push(newOwner);
  saveRegisteredOwners(owners);

  // Initialize fresh workspace with prefilled WhatsApp and generated Shop Name
  const newWorkspace: WorkspaceData = {
    namaPemilik: usernameClean,
    namaToko: generatedShopName,
    emailOwner: email,
    nomorWhatsApp: phoneClean,
    catatanStruk: "Terima Kasih atas Kunjungan Anda!",
    items: [],
    transactions: [],
    barangMasuk: [],
    kasbons: [],
    logs: [],
    subUsers: [],
  };

  saveWorkspace(email, newWorkspace);

  const session: AuthSession = {
    email,
    nama: usernameClean,
    role: "PEMILIK",
    ownerEmail: email,
  };

  saveActiveSession(session);
  logActivityToWorkspace(email, usernameClean, `Registrasi akun & pembuatan toko baru '${generatedShopName}'`);

  return { success: true, session };
}

// Google Login Integration Helper
export function loginWithGoogleMock(emailInput: string, namaGoogle: string, askShopNameCallback: () => string | null): { success: boolean; session?: AuthSession; requestShopName?: boolean; error?: string } {
  const email = emailInput.trim().toLowerCase();
  const owners = getRegisteredOwners();

  // check if owner exists
  const owner = owners.find((o) => o.email.toLowerCase() === email);
  if (owner) {
    const session: AuthSession = {
      email: owner.email,
      nama: owner.namaPemilik,
      role: "PEMILIK",
      ownerEmail: owner.email,
    };
    saveActiveSession(session);
    logActivityToWorkspace(owner.email, owner.namaPemilik, `Login via Google berhasil`);
    return { success: true, session };
  }

  // check if sub-user exists
  for (const o of owners) {
    const ws = getWorkspace(o.email);
    if (ws && ws.subUsers) {
      const foundSub = ws.subUsers.find((s) => s.email.toLowerCase() === email);
      if (foundSub) {
        const session: AuthSession = {
          email: foundSub.email,
          nama: foundSub.nama,
          role: foundSub.role,
          ownerEmail: o.email,
        };
        saveActiveSession(session);
        logActivityToWorkspace(o.email, foundSub.nama, `Login via Google berhasil (${foundSub.role})`);
        return { success: true, session };
      }
    }
  }

  // If new, caller must trigger a prompt for shop name
  return { success: false, requestShopName: true };
}

// Create new owner account specifically for Google Sign-In
export function completeGoogleRegistration(emailInput: string, namaGoogle: string, namaToko: string): AuthSession {
  const email = emailInput.trim().toLowerCase();
  const owners = getRegisteredOwners();

  const newOwner: OwnerRecord = {
    namaPemilik: namaGoogle,
    namaToko: namaToko,
    email,
    password: "Logged-With-Google", // random placeholder
    tanggalRegistrasi: new Date().toISOString(),
  };

  owners.push(newOwner);
  saveRegisteredOwners(owners);

  const newWorkspace: WorkspaceData = {
    namaPemilik: namaGoogle,
    namaToko: namaToko,
    emailOwner: email,
    nomorWhatsApp: "",
    catatanStruk: "Terima Kasih atas Kunjungan Anda!",
    items: [],
    transactions: [],
    barangMasuk: [],
    kasbons: [],
    logs: [],
    subUsers: [],
  };

  saveWorkspace(email, newWorkspace);

  const session: AuthSession = {
    email,
    nama: namaGoogle,
    role: "PEMILIK",
    ownerEmail: email,
  };

  saveActiveSession(session);
  logActivityToWorkspace(email, namaGoogle, `Registrasi akun Google & pembuatan toko baru '${namaToko}'`);

  return session;
}

// 4. Utility to append activity logs
export function logActivityToWorkspace(ownerEmail: string, user: string, aktivitas: string) {
  const ws = getWorkspace(ownerEmail);
  if (!ws) return;

  const now = new Date();
  const tglLocal = now.toLocaleDateString("id-ID", { year: "numeric", month: "2-digit", day: "2-digit" }).split("/").reverse().join("-");
  const jamLocal = now.toLocaleTimeString("id-ID", { hour12: false });

  const newLog: LogAktivitas = {
    id: `LOG-${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
    tanggal: tglLocal,
    jam: jamLocal,
    pengguna: user,
    aktivitas,
  };

  ws.logs = [newLog, ...(ws.logs || [])].slice(0, 500); // keep max 500 logs
  saveWorkspace(ownerEmail, ws);
}

// 5. Automated Backup Helper
export function generateAutoBackup(ws: WorkspaceData) {
  try {
    const backupObj = {
      backupType: "AUTOMATIC",
      timestamp: new Date().toISOString(),
      workspace: ws
    };
    localStorage.setItem(`KASIR_AI_AUTOBACKUP_${ws.emailOwner}`, JSON.stringify(backupObj));
  } catch (err) {
    console.error("Auto backup failed", err);
  }
}
