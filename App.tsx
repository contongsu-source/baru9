
import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, 
  QrCode, 
  Camera, 
  Users, 
  CheckCircle, 
  FileText, 
  Wallet, 
  Plus, 
  X,
  Trash2,
  AlertCircle,
  Clock,
  LogOut,
  LogIn,
  Edit2,
  Building,
  UploadCloud,
  RefreshCw,
  Download,
  Upload,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  Menu,
  Printer,
  Image as ImageIcon,
  ReceiptText,
  Trash,
  Calendar,
  History,
  UserCheck,
  UserMinus,
  PenTool,
  Mic,
  MicOff,
  Copy,
  StickyNote,
  FileAudio,
  Type as TypeIcon,
  Save,
  Database,
  Banknote,
  MinusCircle,
  Settings,
  ListFilter,
  Eye,
  CreditCard,
  Hash
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { GoogleGenAI } from "@google/genai";
import { 
  TabType, 
  Employee, 
  Attendance, 
  Transaction,
  Invoice,
  InvoiceItem,
  CustomField,
  CompanyConfig,
  Kasbon
} from './types.ts';
import { 
  formatIDR, 
  formatDateID, 
  calculateOvertime 
} from './utils.ts';

const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const endOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
const parseISO = (dateStr: string) => {
  const parts = dateStr.split('-');
  return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
};

interface VoiceNote {
  id: string;
  text: string;
  timestamp: number;
}

const QuickAction: React.FC<{ icon: React.ReactNode, label: string, onClick: () => void, color: string }> = ({ icon, label, onClick, color }) => (
  <button onClick={onClick} className="flex flex-col items-center gap-2 group active:scale-90 transition-all">
    <div className={`w-14 h-14 xs:w-16 xs:h-16 rounded-[1.5rem] ${color} flex items-center justify-center text-white shadow-lg shadow-indigo-100/50 group-hover:scale-105 transition-transform`}>
      {icon}
    </div>
    <span className="text-[10px] font-bold tracking-tight text-slate-500 text-center leading-tight">{label}</span>
  </button>
);

const NavItem: React.FC<{ active: boolean, onClick: () => void, icon: React.ReactNode, label: string }> = ({ active, onClick, icon, label }) => (
  <button onClick={onClick} className={`flex flex-col items-center justify-center flex-1 h-full gap-1 transition-all ${active ? 'text-indigo-600' : 'text-slate-400'}`}>
    <div className={`transition-transform duration-300 ${active ? 'scale-110 -translate-y-1' : ''}`}>
      {React.cloneElement(icon as React.ReactElement<any>, { size: 22, strokeWidth: active ? 2.5 : 2 })}
    </div>
    <span className={`text-[9px] font-bold tracking-tight transition-opacity ${active ? 'opacity-100' : 'opacity-60'}`}>{label}</span>
  </button>
);

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>(TabType.DASHBOARD);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [kasbons, setKasbons] = useState<Kasbon[]>([]);
  const [companyConfig, setCompanyConfig] = useState<CompanyConfig>({
    name: 'CV Sembilan Bintang Abadi',
    address: 'Jl. Utama No. 9, Kota Baru'
  });
  const [lastUpdated, setLastUpdated] = useState<number>(() => Number(localStorage.getItem('9ba_last_update')) || 0);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Modals & UI States
  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [showManualAttendance, setShowManualAttendance] = useState(false);
  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [showKasbonForm, setShowKasbonForm] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showCompanyEdit, setShowCompanyEdit] = useState(false);
  const [selectedQR, setSelectedQR] = useState<Employee | null>(null);
  const [selectedPayslip, setSelectedPayslip] = useState<any | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [scannerActive, setScannerActive] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [alert, setAlert] = useState<{ message: string, type: 'success' | 'error' | 'info' } | null>(null);

  // Invoice Form State
  const [newInvoiceItems, setNewInvoiceItems] = useState<InvoiceItem[]>([{ deskripsi: '', qty: 1, harga: 0 }]);

  // AI & Voice State
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [manualNoteText, setManualNoteText] = useState("");
  const [noteMode, setNoteMode] = useState<'voice' | 'manual'>('voice');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const importFileRef = useRef<HTMLInputElement>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanned = useRef<{id: string, time: number} | null>(null);
  const payslipRef = useRef<HTMLDivElement>(null);
  const invoiceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedEmp = localStorage.getItem('9ba_emp');
    const savedAbs = localStorage.getItem('9ba_abs');
    const savedTrx = localStorage.getItem('9ba_trx');
    const savedInv = localStorage.getItem('9ba_inv');
    const savedNotes = localStorage.getItem('9ba_notes');
    const savedKasbons = localStorage.getItem('9ba_kasbons');
    const savedCompany = localStorage.getItem('9ba_company');
    if (savedEmp) setEmployees(JSON.parse(savedEmp));
    if (savedAbs) setAttendances(JSON.parse(savedAbs));
    if (savedTrx) setTransactions(JSON.parse(savedTrx));
    if (savedInv) setInvoices(JSON.parse(savedInv));
    if (savedNotes) setNotes(JSON.parse(savedNotes));
    if (savedKasbons) setKasbons(JSON.parse(savedKasbons));
    if (savedCompany) setCompanyConfig(JSON.parse(savedCompany));
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem('9ba_emp', JSON.stringify(employees));
    localStorage.setItem('9ba_abs', JSON.stringify(attendances));
    localStorage.setItem('9ba_trx', JSON.stringify(transactions));
    localStorage.setItem('9ba_inv', JSON.stringify(invoices));
    localStorage.setItem('9ba_notes', JSON.stringify(notes));
    localStorage.setItem('9ba_kasbons', JSON.stringify(kasbons));
    localStorage.setItem('9ba_company', JSON.stringify(companyConfig));
    localStorage.setItem('9ba_last_update', lastUpdated.toString());
  }, [employees, attendances, transactions, invoices, notes, kasbons, companyConfig, lastUpdated]);

  const showAlert = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setAlert({ message, type });
    setTimeout(() => setAlert(null), 3000);
  };

  // --- AI CATATAN ---
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        processVoiceToText(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };
      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) { showAlert("Gagal akses mik", "error"); }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processVoiceToText = async (blob: Blob) => {
    setIsProcessingVoice(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64Audio = (reader.result as string).split(',')[1];
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const result = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: [{ parts: [{ inlineData: { data: base64Audio, mimeType: blob.type || 'audio/webm' } }, { text: "Tolong tuliskan apa yang dikatakan dalam rekaman ini menjadi catatan teks Bahasa Indonesia yang rapi." }] }]
        });
        saveNote(result.text?.trim() || "Tidak ada suara terdeteksi.");
      };
    } catch (e) { showAlert("Gagal proses AI", "error"); } finally { setIsProcessingVoice(false); }
  };

  const saveNote = (text: string) => {
    if (!text.trim()) return;
    setNotes([{ id: `NOTE${Date.now()}`, text, timestamp: Date.now() }, ...notes]);
    showAlert("Catatan AI disimpan", "success");
    setManualNoteText(""); setShowNoteModal(false);
  };

  // --- ABSENSI & LEMBUR ---
  const handleScanResult = (id: string) => {
    const nowTime = Date.now();
    if (lastScanned.current?.id === id && (nowTime - lastScanned.current.time < 3000)) return;
    lastScanned.current = { id, time: nowTime };
    const emp = employees.find(e => e.id === id);
    if (!emp) return showAlert("ID Tidak Ditemukan", "error");
    const today = format(new Date(), 'yyyy-MM-dd');
    const now = format(new Date(), 'HH.mm');
    const exist = attendances.find(a => a.karyawanId === id && a.tanggal === today);
    
    if (exist && exist.jamPulang) return showAlert("Sudah absen pulang", "info");
    
    if (exist) {
      const lembur = calculateOvertime(exist.jamMasuk!, now, emp.jamNormal);
      setAttendances(attendances.map(a => a.id === exist.id ? {...a, jamPulang: now, status: 'Pulang', lembur} : a));
    } else {
      setAttendances([...attendances, { id: `ABS${nowTime}`, karyawanId: id, nama: emp.nama, tanggal: today, jamMasuk: now, jamPulang: null, lembur: 0, status: 'Hadir', keterangan: 'Scan QR', timestamp: nowTime }]);
    }
    showAlert(`Absen Berhasil: ${emp.nama}`, "success");
  };

  const handleManualAbsensi = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const empId = f.get('empId') as string;
    const emp = employees.find(e => e.id === empId);
    if (!emp) return;
    const tgl = f.get('tgl') as string;
    const masukRaw = f.get('masuk') as string;
    const pulangRaw = f.get('pulang') as string;
    const masuk = masukRaw.replace(':', '.');
    const pulang = pulangRaw ? pulangRaw.replace(':', '.') : '';
    
    const manualLembur = f.get('lembur') ? Number(f.get('lembur')) : null;
    const autoLembur = pulang ? calculateOvertime(masuk, pulang, emp.jamNormal) : 0;
    const finalLembur = manualLembur !== null ? manualLembur : autoLembur;
    
    setAttendances([...attendances, { 
      id: `ABS${Date.now()}`, 
      karyawanId: empId, 
      nama: emp.nama, 
      tanggal: tgl, 
      jamMasuk: masuk, 
      jamPulang: pulang || null, 
      lembur: finalLembur, 
      status: pulang ? 'Pulang' : 'Hadir', 
      keterangan: 'Input Manual', 
      timestamp: Date.now() 
    }]);
    setShowManualAttendance(false);
    showAlert("Absensi berhasil dicatat", "success");
  };

  // --- KASBON ---
  const handleSaveKasbon = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const empId = f.get('karyawanId') as string;
    const emp = employees.find(e => e.id === empId);
    if (!emp) return;
    const jumlah = Number(f.get('jumlah'));
    const tgl = f.get('tanggal') as string;
    
    const newKasbon: Kasbon = { 
      id: `KBN${Date.now()}`, 
      karyawanId: empId, 
      nama: emp.nama, 
      tanggal: tgl, 
      jumlah, 
      status: 'Hutang', 
      timestamp: Date.now() 
    };

    setKasbons([...kasbons, newKasbon]);
    setTransactions([...transactions, { 
      id: `TRX_KBN_${Date.now()}`, 
      jenis: 'pengeluaran', 
      tanggal: tgl, 
      jumlah, 
      kategori: 'Kasbon', 
      keterangan: `Pinjaman: ${emp.nama}`, 
      timestamp: Date.now() 
    }]);
    setShowKasbonForm(false); 
    showAlert("Kasbon dicatat & saldo dikurangi", "success");
  };

  const handleMarkLunas = (id: string) => {
    const kbn = kasbons.find(k => k.id === id);
    if (!kbn) return;
    
    setKasbons(kasbons.map(k => k.id === id ? { ...k, status: 'Lunas' } : k));
    setTransactions([...transactions, { 
      id: `TRX_KBN_LNS_${Date.now()}`, 
      jenis: 'pemasukan', 
      tanggal: format(new Date(), 'yyyy-MM-dd'), 
      jumlah: kbn.jumlah, 
      kategori: 'Pelunasan Kasbon', 
      keterangan: `Pelunasan: ${kbn.nama}`, 
      timestamp: Date.now() 
    }]);
    showAlert("Kasbon ditandai lunas", "success");
  };

  // --- INVOICE ---
  const handleAddInvoiceItem = () => {
    setNewInvoiceItems([...newInvoiceItems, { deskripsi: '', qty: 1, harga: 0 }]);
  };

  const handleUpdateInvoiceItem = (index: number, field: keyof InvoiceItem, value: any) => {
    const items = [...newInvoiceItems];
    items[index] = { ...items[index], [field]: field === 'deskripsi' ? value : Number(value) };
    setNewInvoiceItems(items);
  };

  const handleRemoveInvoiceItem = (index: number) => {
    if (newInvoiceItems.length === 1) return;
    setNewInvoiceItems(newInvoiceItems.filter((_, i) => i !== index));
  };

  const handleSaveInvoice = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const klien = f.get('klien') as string;
    const nomor = f.get('nomor') as string;
    const tanggal = f.get('tanggal') as string;
    const total = newInvoiceItems.reduce((acc, item) => acc + (item.qty * item.harga), 0);
    
    const newInvoice: Invoice = {
      id: `INV${Date.now()}`,
      nomor,
      tanggal,
      klien,
      items: newInvoiceItems,
      total,
      timestamp: Date.now()
    };

    setInvoices([newInvoice, ...invoices]);
    setShowInvoiceForm(false);
    setNewInvoiceItems([{ deskripsi: '', qty: 1, harga: 0 }]);
    showAlert("Invoice berhasil dibuat", "success");
  };

  // --- PROFIL PERUSAHAAN ---
  const handleSaveCompany = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const data = {
      name: f.get('name') as string,
      address: f.get('address') as string
    };
    setCompanyConfig(data);
    setShowCompanyEdit(false);
    showAlert("Profil perusahaan diperbarui", "success");
  };

  // --- BACKUP & RESTORE ---
  const handleExportData = () => {
    const data = { 
      employees, 
      attendances, 
      transactions, 
      notes, 
      kasbons, 
      invoices,
      companyConfig, 
      lastUpdated: Date.now(),
      version: "3.2"
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `9BA_FullBackup_${format(new Date(), 'yyyyMMdd_HHmm')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showAlert("Data berhasil diekspor", "success");
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.employees) setEmployees(data.employees);
        if (data.attendances) setAttendances(data.attendances);
        if (data.transactions) setTransactions(data.transactions);
        if (data.notes) setNotes(data.notes);
        if (data.kasbons) setKasbons(data.kasbons);
        if (data.invoices) setInvoices(data.invoices);
        if (data.companyConfig) setCompanyConfig(data.companyConfig);
        showAlert("Data berhasil dipulihkan!", "success");
        setShowSidebar(false);
      } catch (err) {
        showAlert("Gagal: File tidak valid!", "error");
      }
    };
    reader.readAsText(file);
    if (importFileRef.current) importFileRef.current.value = "";
  };

  const handleSaveEmployee = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const data = { nama: f.get('nama') as string, gajiHarian: Number(f.get('gH')), gajiLembur: Number(f.get('gL')), telepon: f.get('tel') as string, alamat: f.get('alamat') as string };
    if (editingEmployee) {
      setEmployees(employees.map(emp => emp.id === editingEmployee.id ? { ...emp, ...data } : emp));
    } else {
      setEmployees([...employees, { id: `EMP${Date.now()}`, ...data, jamNormal: 8, tanggalDaftar: new Date().toISOString(), status: 'Aktif' } as Employee]);
    }
    setShowEmployeeForm(false); showAlert("Data staf disimpan", "success");
  };

  const handlePrintAll = () => {
    window.print();
  };

  const downloadPayslipAsImage = async (ref: React.RefObject<HTMLDivElement>, fileName: string) => {
    if (!ref.current) return;
    const canvas = await html2canvas(ref.current, { backgroundColor: '#ffffff', scale: 3 });
    const link = document.createElement('a'); link.download = fileName; link.href = canvas.toDataURL("image/jpeg", 0.9); link.click();
  };

  return (
    <div className="min-h-screen bg-[#F9FAFF] text-slate-900 pb-safe">
      <main className="max-w-md mx-auto px-4 pt-4">
        
        {/* DASHBOARD */}
        {activeTab === TabType.DASHBOARD && (
          <div className="space-y-6 pb-24">
            <header className="flex justify-between items-center px-1">
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-100"><Building size={20}/></div>
                 <div><h1 className="text-xl font-black tracking-tighter leading-none mb-1">{companyConfig.name}</h1><p className="text-[9px] font-black uppercase text-slate-400 tracking-widest">{formatDateID(currentTime)}</p></div>
              </div>
              <button onClick={() => setShowSidebar(true)} className="w-10 h-10 bg-white rounded-xl border flex items-center justify-center shadow-sm active:bg-slate-50"><Menu size={18}/></button>
            </header>

            <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 rounded-[2.5rem] p-8 text-white shadow-xl relative overflow-hidden">
               <div className="relative z-10">
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/50 mb-1">Total Saldo Kas</p>
                  <h2 className="text-3xl font-black tracking-tighter">{formatIDR(transactions.reduce((acc, t) => t.jenis === 'pemasukan' ? acc + t.jumlah : acc - t.jumlah, 0))}</h2>
               </div>
               <Building className="absolute -right-12 -bottom-12 text-white/5" size={180} />
            </div>

            <div className="grid grid-cols-3 gap-y-6 gap-x-2 px-1">
               <QuickAction icon={<Camera size={26}/>} label="Scan QR" onClick={() => setActiveTab(TabType.SCANNER)} color="bg-indigo-600" />
               <QuickAction icon={<Plus size={26}/>} label="Absensi" onClick={() => setShowManualAttendance(true)} color="bg-emerald-500" />
               <QuickAction icon={<StickyNote size={26}/>} label="Catatan AI" onClick={() => setShowNoteModal(true)} color="bg-rose-500" />
               <QuickAction icon={<Wallet size={26}/>} label="Buku Kas" onClick={() => setActiveTab(TabType.KAS)} color="bg-amber-500" />
               <QuickAction icon={<Banknote size={26}/>} label="Pinjaman" onClick={() => setShowKasbonForm(true)} color="bg-violet-600" />
               <QuickAction icon={<ReceiptText size={26}/>} label="Invoice" onClick={() => setActiveTab(TabType.INVOICE)} color="bg-blue-600" />
            </div>

            <div className="space-y-3">
               <div className="flex justify-between items-center px-1">
                 <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Kasbon Belum Lunas</h3>
                 <button onClick={() => setActiveTab(TabType.KASBON)} className="text-[10px] font-black text-indigo-600 uppercase">Lihat Semua</button>
               </div>
               {kasbons.filter(k => k.status === 'Hutang').length > 0 ? kasbons.filter(k => k.status === 'Hutang').slice(0, 3).map(k => (
                 <div key={k.id} className="bg-white p-4 rounded-2xl border border-slate-100 flex justify-between items-center shadow-sm">
                    <div className="flex items-center gap-3">
                       <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-50 text-rose-600 font-black text-xs">{k.nama.charAt(0)}</div>
                       <div><p className="font-bold text-xs leading-none mb-1">{k.nama}</p><p className="text-[8px] font-bold text-slate-400 uppercase">{format(parseISO(k.tanggal), 'dd MMM')}</p></div>
                    </div>
                    <div className="text-right">
                       <p className="font-black text-xs text-rose-600 mb-1">-{formatIDR(k.jumlah).replace('Rp', '')}</p>
                       <button onClick={() => handleMarkLunas(k.id)} className="text-[8px] font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">Lunasi</button>
                    </div>
                 </div>
               )) : <div className="py-6 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200"><p className="text-[9px] font-bold text-slate-300 uppercase">Tidak ada kasbon tertunggak</p></div>}
            </div>
          </div>
        )}

        {/* INVOICE TAB */}
        {activeTab === TabType.INVOICE && (
          <div className="space-y-6 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-300">
             <div className="flex justify-between items-center px-1">
                <h1 className="text-2xl font-black tracking-tighter">Manajemen Invoice</h1>
                <button onClick={() => setShowInvoiceForm(true)} className="w-10 h-10 bg-indigo-600 text-white rounded-xl shadow-lg flex items-center justify-center active:scale-95"><Plus size={20}/></button>
             </div>
             <div className="space-y-3">
                {invoices.length > 0 ? invoices.map(inv => (
                  <div key={inv.id} className="bg-white p-5 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-4" onClick={() => setSelectedInvoice(inv)}>
                    <div className="flex justify-between items-start">
                       <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center"><FileText size={20}/></div>
                          <div><h3 className="font-black text-slate-800 text-sm leading-none mb-1">{inv.klien}</h3><p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">#{inv.nomor} • {formatDateID(inv.tanggal)}</p></div>
                       </div>
                       <ChevronRight className="text-slate-300" size={18} />
                    </div>
                    <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl">
                       <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">{inv.items.length} Item</span>
                       <span className="font-black text-xs text-indigo-600">{formatIDR(inv.total)}</span>
                    </div>
                  </div>
                )) : <div className="py-20 text-center text-slate-200 font-black uppercase text-xs">Belum ada invoice dibuat</div>}
             </div>
          </div>
        )}

        {/* KASBON TAB (Detailed) */}
        {activeTab === TabType.KASBON && (
           <div className="space-y-6 pb-24">
              <div className="flex justify-between items-center px-1">
                 <h1 className="text-2xl font-black tracking-tighter">Riwayat Pinjaman</h1>
                 <button onClick={() => setShowKasbonForm(true)} className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg active:scale-95"><Plus size={20}/></button>
              </div>
              <div className="space-y-3">
                 {kasbons.length > 0 ? kasbons.slice().reverse().map(k => (
                    <div key={k.id} className="bg-white p-5 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center justify-between">
                       <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${k.status === 'Lunas' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}><CreditCard size={20}/></div>
                          <div><h4 className="font-black text-slate-800 text-sm leading-none mb-1">{k.nama}</h4><p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{formatDateID(k.tanggal)}</p></div>
                       </div>
                       <div className="text-right">
                          <p className="font-black text-xs mb-1">{formatIDR(k.jumlah)}</p>
                          <span className={`text-[8px] font-black uppercase px-2 py-1 rounded-lg ${k.status === 'Lunas' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{k.status}</span>
                       </div>
                    </div>
                 )) : <div className="py-20 text-center text-slate-200 font-black uppercase text-xs">Tidak ada data kasbon</div>}
              </div>
           </div>
        )}

        {/* RIWAYAT ABSENSI */}
        {activeTab === TabType.ABSENSI && (
          <div className="space-y-6 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-300">
             <div className="flex justify-between items-center px-1">
                <h1 className="text-2xl font-black tracking-tighter">Log Absensi</h1>
                <button onClick={() => setShowManualAttendance(true)} className="w-10 h-10 bg-indigo-600 text-white rounded-xl shadow-lg flex items-center justify-center active:scale-95"><Plus size={20}/></button>
             </div>
             <div className="space-y-3">
                {attendances.length > 0 ? attendances.slice().reverse().map(a => {
                   const emp = employees.find(e => e.id === a.karyawanId);
                   const totalLemburRp = a.lembur * (emp?.gajiLembur || 0);
                   return (
                   <div key={a.id} className="bg-white p-5 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-4">
                      <div className="flex justify-between items-start">
                         <div className="flex items-center gap-4">
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${a.status === 'Pulang' ? 'bg-amber-50 text-amber-600' : 'bg-indigo-50 text-indigo-600'}`}><Clock size={20}/></div>
                            <div><h3 className="font-black text-slate-800 text-sm leading-none mb-1">{a.nama}</h3><p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{formatDateID(a.tanggal)}</p></div>
                         </div>
                         <button onClick={() => { if(confirm('Hapus log ini?')) setAttendances(attendances.filter(item => item.id !== a.id)); }} className="p-2 text-rose-200 active:text-rose-500"><Trash2 size={16}/></button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                         <div><p className="text-[8px] font-black uppercase text-slate-400 mb-1">Masuk</p><p className="font-black text-slate-800 text-xs">{a.jamMasuk || '--.--'}</p></div>
                         <div><p className="text-[8px] font-black uppercase text-slate-400 mb-1">Pulang</p><p className="font-black text-slate-800 text-xs">{a.jamPulang || '--.--'}</p></div>
                      </div>
                      <div className="flex justify-between items-center bg-slate-50 p-3 rounded-2xl">
                         <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-lg ${a.status === 'Pulang' ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-indigo-700'}`}>{a.status}</span>
                         {a.lembur > 0 && (
                           <div className="text-right">
                             <p className="text-[8px] font-black text-emerald-600 uppercase tracking-widest">{a.lembur} Jam Lembur</p>
                             <p className="text-[7px] font-bold text-slate-400 uppercase tracking-widest">{formatIDR(totalLemburRp)}</p>
                           </div>
                         )}
                      </div>
                   </div>
                )}) : <div className="py-20 text-center text-slate-200 font-black uppercase text-xs">Belum ada data log absensi</div>}
             </div>
          </div>
        )}

        {/* SCANNER */}
        {activeTab === TabType.SCANNER && (
          <div className="space-y-6 pb-24 animate-in slide-in-from-bottom">
             <h1 className="text-2xl font-black tracking-tighter">Scanner Absensi</h1>
             <div className="bg-white p-6 rounded-[2.5rem] border shadow-lg">
                <div id="reader" className="w-full aspect-square bg-slate-900 rounded-3xl overflow-hidden flex items-center justify-center">
                   {!scannerActive && <Camera size={40} className="text-white opacity-20" />}
                </div>
                <button onClick={() => {
                  if(scannerActive) { scannerRef.current?.stop(); setScannerActive(false); } 
                  else {
                    setScannerActive(true);
                    setTimeout(() => {
                      const scanner = new Html5Qrcode("reader"); scannerRef.current = scanner;
                      scanner.start({ facingMode: "environment" }, { fps: 15, qrbox: 250 }, handleScanResult, () => {});
                    }, 500);
                  }
                }} className={`w-full py-5 rounded-2xl mt-6 font-black text-base shadow-lg transition-all active:scale-95 ${scannerActive ? 'bg-rose-500 text-white' : 'bg-indigo-600 text-white'}`}>
                   {scannerActive ? 'Matikan Kamera' : 'Mulai Scanner'}
                </button>
             </div>
          </div>
        )}

        {/* DATA STAF */}
        {activeTab === TabType.KARYAWAN && (
           <div className="space-y-6 pb-24">
              <div className="flex justify-between items-center px-1">
                <h1 className="text-2xl font-black tracking-tighter">Database Staf</h1>
                <button onClick={() => { setEditingEmployee(null); setShowEmployeeForm(true); }} className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg active:scale-95"><Plus size={20}/></button>
             </div>
             <div className="grid gap-3">
                {employees.length > 0 ? employees.map(emp => (
                  <div key={emp.id} className="bg-white p-4 rounded-2xl border flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                      <div onClick={() => setSelectedQR(emp)} className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-indigo-600 active:bg-indigo-100 shadow-sm border border-slate-100"><QrCode size={18}/></div>
                      <div><h4 className="font-bold text-xs">{emp.nama}</h4><p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{emp.id} • {formatIDR(emp.gajiHarian)}</p></div>
                    </div>
                    <div className="flex gap-1">
                       <button onClick={() => { setEditingEmployee(emp); setShowEmployeeForm(true); }} className="p-2 text-slate-300 active:text-indigo-600"><Edit2 size={14}/></button>
                       <button onClick={() => { if(confirm(`Hapus ${emp.nama}?`)) setEmployees(employees.filter(e => e.id !== emp.id)); }} className="p-2 text-rose-300 active:text-rose-500"><Trash2 size={14}/></button>
                    </div>
                  </div>
                )) : <div className="py-20 text-center text-slate-300 font-black uppercase text-xs">Tidak ada data staf</div>}
             </div>
           </div>
        )}

        {/* SLIP GAJI */}
        {activeTab === TabType.SLIPGAJI && (
           <div className="space-y-6 pb-24">
              <div className="flex justify-between items-center px-1">
                <h1 className="text-2xl font-black tracking-tighter">Slip Gaji</h1>
                <button onClick={handlePrintAll} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg active:scale-95"><Printer size={16}/> Cetak Semua</button>
              </div>
              <div className="grid gap-3">
                 {employees.map(emp => {
                    const mStart = startOfMonth(currentTime); const mEnd = endOfMonth(currentTime);
                    const abs = attendances.filter(a => a.karyawanId === emp.id && parseISO(a.tanggal) >= mStart && parseISO(a.tanggal) <= mEnd);
                    const kbn = kasbons.filter(k => k.karyawanId === emp.id && k.status === 'Hutang' && parseISO(k.tanggal) >= mStart && parseISO(k.tanggal) <= mEnd);
                    const totalKbn = kbn.reduce((s, k) => s + k.jumlah, 0);
                    const hadir = abs.length; const lembur = abs.reduce((s, a) => s + (a.lembur || 0), 0);
                    const total = (hadir * emp.gajiHarian) + (lembur * emp.gajiLembur) - totalKbn;

                    return (
                      <div key={emp.id} className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex items-center justify-between active:bg-slate-50" onClick={() => {
                        setSelectedPayslip({ employee: emp, summary: { totalHadir: hadir, totalLembur: lembur, gajiPokok: hadir * emp.gajiHarian, bonusLembur: lembur * emp.gajiLembur, totalKasbon: totalKbn, totalGaji: total, periode: format(currentTime, 'MMMM yyyy') } });
                      }}>
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 font-black text-xs">{emp.nama.charAt(0)}</div>
                             <div><h4 className="font-black text-slate-800 text-sm leading-none mb-1">{emp.nama}</h4><p className="text-[8px] font-bold text-slate-400 uppercase">{formatIDR(total)}</p></div>
                          </div>
                          <ChevronRight className="text-slate-300" size={16} />
                      </div>
                    );
                 })}
              </div>
           </div>
        )}

        {/* KAS BUKU */}
        {activeTab === TabType.KAS && (
          <div className="space-y-6 pb-24">
             <div className="flex justify-between items-center px-1">
                <h1 className="text-2xl font-black tracking-tighter">Buku Kas</h1>
                <div className="flex gap-2">
                   <button onClick={() => setShowTransactionForm(true)} className="w-10 h-10 bg-indigo-600 text-white rounded-xl shadow-lg flex items-center justify-center active:scale-95"><Plus size={20}/></button>
                </div>
             </div>
             <div className="space-y-2">
                {transactions.length > 0 ? transactions.slice().sort((a,b) => b.timestamp - a.timestamp).map(t => (
                  <div key={t.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex justify-between items-center">
                     <div><p className="font-bold text-xs text-slate-800 leading-none mb-1">{t.keterangan}</p><p className="text-[8px] font-black text-slate-400 uppercase">{format(parseISO(t.tanggal), 'dd MMM')} • {t.kategori}</p></div>
                     <p className={`font-black text-xs ${t.jenis === 'pemasukan' ? 'text-emerald-600' : 'text-rose-600'}`}>{t.jenis === 'pemasukan' ? '+' : '-'}{formatIDR(t.jumlah).replace('Rp', '')}</p>
                  </div>
                )) : <div className="py-20 text-center text-slate-300 font-bold uppercase text-[10px]">Belum ada riwayat keuangan</div>}
             </div>
          </div>
        )}
      </main>

      {/* --- MODALS --- */}

      {/* MODAL INVOICE FORM */}
      {showInvoiceForm && (
        <div className="fixed inset-0 z-[1600] bg-slate-900/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-[2.5rem] p-8 shadow-2xl animate-in slide-in-from-bottom overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-6"><h2 className="text-xl font-black tracking-tighter">Buat Invoice Baru</h2><button onClick={() => setShowInvoiceForm(false)} className="p-2 text-slate-300"><X size={24}/></button></div>
            <form onSubmit={handleSaveInvoice} className="space-y-4">
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Nama Klien / Instansi</p><input name="klien" required placeholder="PT. ABC Indonesia" className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                 <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Nomor Invoice</p><input name="nomor" required placeholder="INV/2024/001" defaultValue={`INV/${new Date().getFullYear()}/${invoices.length + 1}`} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
                 <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Tanggal</p><input name="tanggal" type="date" required defaultValue={format(new Date(), 'yyyy-MM-dd')} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
              </div>
              
              <div className="pt-4 space-y-3">
                 <div className="flex justify-between items-center"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Item Layanan/Barang</p><button type="button" onClick={handleAddInvoiceItem} className="text-[8px] font-black uppercase text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg">Tambah Item</button></div>
                 {newInvoiceItems.map((item, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-2xl space-y-3 relative">
                       {newInvoiceItems.length > 1 && <button type="button" onClick={() => handleRemoveInvoiceItem(idx)} className="absolute top-2 right-2 text-rose-300"><Trash size={14}/></button>}
                       <input value={item.deskripsi} onChange={e => handleUpdateInvoiceItem(idx, 'deskripsi', e.target.value)} required placeholder="Deskripsi item..." className="w-full p-2 bg-transparent border-b border-slate-200 font-bold text-xs outline-none" />
                       <div className="grid grid-cols-2 gap-2">
                          <input type="number" value={item.qty} onChange={e => handleUpdateInvoiceItem(idx, 'qty', e.target.value)} required placeholder="Qty" className="w-full p-2 bg-white rounded-lg font-black text-xs outline-none" />
                          <input type="number" value={item.harga} onChange={e => handleUpdateInvoiceItem(idx, 'harga', e.target.value)} required placeholder="Harga Satuan" className="w-full p-2 bg-white rounded-lg font-black text-xs outline-none" />
                       </div>
                    </div>
                 ))}
              </div>

              <div className="pt-6 border-t flex justify-between items-center">
                 <p className="text-[10px] font-black uppercase text-slate-400">Total Estimasi</p>
                 <p className="text-lg font-black text-indigo-600">{formatIDR(newInvoiceItems.reduce((acc, i) => acc + (i.qty * i.harga), 0))}</p>
              </div>

              <button type="submit" className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black text-xs uppercase shadow-lg active:scale-95 mt-4">Simpan Invoice</button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL INVOICE DETAIL VIEW */}
      {selectedInvoice && (
         <div className="fixed inset-0 z-[1700] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95">
               <div className="p-8 bg-white max-h-[80vh] overflow-y-auto" ref={invoiceRef}>
                  <div className="flex justify-between items-start mb-8">
                     <div><h2 className="text-xl font-black tracking-tighter uppercase mb-1">{companyConfig.name}</h2><p className="text-[7px] text-slate-400 uppercase font-bold max-w-[150px] leading-tight">{companyConfig.address}</p></div>
                     <div className="text-right"><h3 className="text-lg font-black text-indigo-600 uppercase">INVOICE</h3><p className="text-[8px] font-black text-slate-400">#{selectedInvoice.nomor}</p></div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mb-8">
                     <div><p className="text-[8px] font-black text-slate-400 uppercase mb-1">Ditagihkan Ke:</p><p className="text-[11px] font-black leading-tight">{selectedInvoice.klien}</p></div>
                     <div className="text-right"><p className="text-[8px] font-black text-slate-400 uppercase mb-1">Tanggal Terbit:</p><p className="text-[11px] font-black">{formatDateID(selectedInvoice.tanggal)}</p></div>
                  </div>
                  <table className="w-full mb-8">
                     <thead><tr className="border-b text-[8px] font-black text-slate-400 uppercase"><th className="text-left py-2">Deskripsi</th><th className="text-center py-2">Qty</th><th className="text-right py-2">Harga</th><th className="text-right py-2">Total</th></tr></thead>
                     <tbody className="divide-y">
                        {selectedInvoice.items.map((item, idx) => (
                           <tr key={idx} className="text-[10px] font-bold"><td className="py-3 text-slate-700">{item.deskripsi}</td><td className="text-center text-slate-500">{item.qty}</td><td className="text-right text-slate-500">{formatIDR(item.harga).replace('Rp', '')}</td><td className="text-right font-black">{formatIDR(item.qty * item.harga).replace('Rp', '')}</td></tr>
                        ))}
                     </tbody>
                  </table>
                  <div className="bg-slate-900 p-5 rounded-2xl text-white flex justify-between items-center">
                    <span className="text-[9px] font-black uppercase opacity-60">Total Pembayaran</span>
                    <span className="text-base font-black">{formatIDR(selectedInvoice.total)}</span>
                  </div>
                  <div className="mt-10 pt-10 border-t flex justify-between">
                     <div className="text-center w-24"><p className="text-[8px] text-slate-400 uppercase font-bold mb-8">Pelanggan</p><div className="border-b w-full"></div></div>
                     <div className="text-center w-24"><p className="text-[8px] text-slate-400 uppercase font-bold mb-8">Hormat Kami</p><div className="border-b w-full"></div></div>
                  </div>
               </div>
               <div className="p-4 bg-slate-50 flex gap-2"><button onClick={() => downloadPayslipAsImage(invoiceRef, `Invoice_${selectedInvoice.nomor}.jpg`)} className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-black text-[10px] uppercase shadow-lg">Download Image</button><button onClick={() => setSelectedInvoice(null)} className="flex-1 bg-white border py-3 rounded-xl font-black text-[10px] uppercase">Tutup</button></div>
            </div>
         </div>
      )}

      {/* MODAL TRANSACTION FORM (Pemasukan/Pengeluaran) */}
      {showTransactionForm && (
        <div className="fixed inset-0 z-[1600] bg-slate-900/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-[2.5rem] p-8 shadow-2xl animate-in slide-in-from-bottom">
             <div className="flex justify-between items-center mb-6"><h2 className="text-xl font-black tracking-tighter">Catat Transaksi</h2><button onClick={() => setShowTransactionForm(false)} className="p-2 text-slate-300"><X size={24}/></button></div>
             <form onSubmit={(e) => {
               e.preventDefault();
               const f = new FormData(e.currentTarget);
               const jenis = f.get('jenis') as 'pemasukan' | 'pengeluaran';
               const jumlah = Number(f.get('jumlah'));
               const ket = f.get('keterangan') as string;
               const kat = f.get('kategori') as string;
               const newTrx: Transaction = {
                 id: `TRX${Date.now()}`,
                 jenis,
                 jumlah,
                 kategori: kat,
                 keterangan: ket,
                 tanggal: format(new Date(), 'yyyy-MM-dd'),
                 timestamp: Date.now()
               };
               setTransactions([newTrx, ...transactions]);
               setShowTransactionForm(false);
               showAlert("Transaksi berhasil dicatat", "success");
             }} className="space-y-4">
                <div className="flex bg-slate-100 p-1 rounded-2xl mb-4">
                   <label className="flex-1 text-center py-3 rounded-xl font-black text-[10px] uppercase cursor-pointer has-[:checked]:bg-white has-[:checked]:text-emerald-600 has-[:checked]:shadow-sm text-slate-400 transition-all">
                      <input type="radio" name="jenis" value="pemasukan" defaultChecked className="hidden" /> Pemasukan
                   </label>
                   <label className="flex-1 text-center py-3 rounded-xl font-black text-[10px] uppercase cursor-pointer has-[:checked]:bg-white has-[:checked]:text-rose-600 has-[:checked]:shadow-sm text-slate-400 transition-all">
                      <input type="radio" name="jenis" value="pengeluaran" className="hidden" /> Pengeluaran
                   </label>
                </div>
                <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Kategori</p><select name="kategori" className="w-full p-4 bg-slate-50 border-none rounded-xl font-black text-xs outline-none"><option>Operasional</option><option>Gaji Staf</option><option>Bahan Baku</option><option>Penjualan</option><option>Lainnya</option></select></div>
                <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Jumlah (Rp)</p><input name="jumlah" type="number" required placeholder="0" className="w-full p-4 bg-slate-50 rounded-xl font-black text-lg outline-none" /></div>
                <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Keterangan</p><input name="keterangan" required placeholder="Detail transaksi..." className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
                <button type="submit" className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black text-xs uppercase shadow-lg active:scale-95 mt-4">Simpan Transaksi</button>
             </form>
          </div>
        </div>
      )}

      {/* MODAL KASBON FORM */}
      {showKasbonForm && (
        <div className="fixed inset-0 z-[1600] bg-slate-900/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-[2.5rem] p-8 shadow-2xl animate-in slide-in-from-bottom">
            <div className="flex justify-between items-center mb-6"><h2 className="text-xl font-black tracking-tighter">Pinjaman Baru</h2><button onClick={() => setShowKasbonForm(false)} className="p-2 text-slate-300"><X size={24}/></button></div>
            <form onSubmit={handleSaveKasbon} className="space-y-4">
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Pilih Staf</p><select name="karyawanId" required className="w-full p-4 bg-slate-50 border-none rounded-xl font-black text-xs outline-none">{employees.map(e => <option key={e.id} value={e.id}>{e.nama}</option>)}</select></div>
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Jumlah Pinjaman (Rp)</p><input name="jumlah" type="number" required placeholder="Contoh: 50000" className="w-full p-5 bg-slate-50 rounded-xl font-black text-base outline-none" /></div>
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Tanggal</p><input name="tanggal" type="date" required defaultValue={format(new Date(), 'yyyy-MM-dd')} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
              <button type="submit" className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black text-xs uppercase shadow-lg active:scale-95 mt-2">Catat Hutang</button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ABSENSI MANUAL */}
      {showManualAttendance && (
        <div className="fixed inset-0 z-[1600] bg-slate-900/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-[2.5rem] p-8 shadow-2xl animate-in slide-in-from-bottom overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-6"><h2 className="text-xl font-black tracking-tighter">Absensi Manual</h2><button onClick={() => setShowManualAttendance(false)} className="p-2 text-slate-300"><X size={24}/></button></div>
            <form onSubmit={handleManualAbsensi} className="space-y-4">
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Pilih Staf</p><select name="empId" required className="w-full p-4 bg-slate-50 border-none rounded-xl font-black text-xs outline-none">{employees.map(e => <option key={e.id} value={e.id}>{e.nama}</option>)}</select></div>
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Tanggal</p><input name="tgl" type="date" required defaultValue={format(new Date(), 'yyyy-MM-dd')} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                 <div className="space-y-1">
                    <p className="text-[8px] font-black uppercase text-slate-400 ml-1">Jam Masuk</p>
                    <input name="masuk" type="time" required className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" />
                 </div>
                 <div className="space-y-1">
                    <p className="text-[8px] font-black uppercase text-slate-400 ml-1">Jam Pulang</p>
                    <input name="pulang" type="time" className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" />
                 </div>
              </div>
              <div className="space-y-1">
                 <p className="text-[8px] font-black uppercase text-slate-400 ml-1">Lembur Manual (Opsional)</p>
                 <input name="lembur" type="number" step="1" placeholder="Kosongkan jika ingin otomatis" className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" />
              </div>
              <button type="submit" className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black text-xs uppercase shadow-lg active:scale-95 mt-4">Simpan Absen</button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT PROFIL PERUSAHAAN */}
      {showCompanyEdit && (
        <div className="fixed inset-0 z-[1600] bg-slate-900/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-[2.5rem] p-8 shadow-2xl animate-in slide-in-from-bottom">
             <div className="flex justify-between items-center mb-6"><h2 className="text-xl font-black tracking-tighter">Profil Perusahaan</h2><button onClick={() => setShowCompanyEdit(false)} className="p-2 text-slate-300"><X size={24}/></button></div>
             <form onSubmit={handleSaveCompany} className="space-y-4">
                <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Nama Perusahaan</p><input name="name" required defaultValue={companyConfig.name} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
                <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Alamat</p><textarea name="address" required defaultValue={companyConfig.address} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none h-24 resize-none"></textarea></div>
                <button type="submit" className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black text-xs uppercase shadow-lg active:scale-95">Simpan Perubahan</button>
             </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH STAF */}
      {showEmployeeForm && (
        <div className="fixed inset-0 z-[1500] bg-slate-900/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-[2.5rem] p-8 shadow-2xl animate-in slide-in-from-bottom overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-black tracking-tighter">{editingEmployee ? 'Edit Data Staf' : 'Staf Baru'}</h2>
              <button onClick={() => setShowEmployeeForm(false)} className="p-2 text-slate-300"><X size={24}/></button>
            </div>
            <form onSubmit={handleSaveEmployee} className="space-y-4">
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Nama Lengkap</p><input name="nama" required defaultValue={editingEmployee?.nama} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Gaji/Hari</p><input name="gH" type="number" required defaultValue={editingEmployee?.gajiHarian} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
                <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Lembur/Jam</p><input name="gL" type="number" required defaultValue={editingEmployee?.gajiLembur} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
              </div>
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Telepon</p><input name="tel" defaultValue={editingEmployee?.telepon} placeholder="08..." className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none" /></div>
              <div className="space-y-1"><p className="text-[8px] font-black uppercase text-slate-400 ml-1">Alamat</p><textarea name="alamat" defaultValue={editingEmployee?.alamat} className="w-full p-4 bg-slate-50 rounded-xl font-black text-xs outline-none h-20 resize-none"></textarea></div>
              <button type="submit" className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black text-xs uppercase shadow-lg active:scale-95 mt-4">Simpan Staf</button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CATATAN AI */}
      {showNoteModal && (
        <div className="fixed inset-0 z-[1200] bg-slate-900/80 backdrop-blur-xl flex items-center justify-center p-6">
           <div className="bg-white w-full max-w-xs rounded-[3rem] p-8 text-center animate-in zoom-in-95 shadow-2xl">
              <div className="flex justify-between items-center mb-6"><h2 className="text-lg font-black tracking-tighter">Catatan AI</h2><button onClick={() => setShowNoteModal(false)} className="p-2 text-slate-300"><X size={20}/></button></div>
              <div className="flex bg-slate-50 p-1 rounded-2xl mb-6">
                 <button onClick={() => setNoteMode('voice')} className={`flex-1 py-3 rounded-xl font-black text-[9px] uppercase tracking-widest transition-all ${noteMode === 'voice' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}>Suara</button>
                 <button onClick={() => setNoteMode('manual')} className={`flex-1 py-3 rounded-xl font-black text-[9px] uppercase tracking-widest transition-all ${noteMode === 'manual' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}>Tulis</button>
              </div>
              {noteMode === 'voice' ? (
                 <div className="space-y-6">
                    <div onClick={isRecording ? stopRecording : startRecording} className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center cursor-pointer transition-all ${isRecording ? 'bg-rose-500 scale-110 shadow-lg' : 'bg-indigo-600 shadow-lg'}`}>
                       {isRecording ? <Mic size={32} className="text-white animate-pulse" /> : <Mic size={32} className="text-white" />}
                    </div>
                    {isProcessingVoice && <p className="text-[10px] font-black uppercase text-indigo-600 animate-pulse tracking-widest">AI Memproses...</p>}
                 </div>
              ) : (
                 <div className="space-y-4">
                    <textarea value={manualNoteText} onChange={(e) => setManualNoteText(e.target.value)} placeholder="Tulis catatan..." className="w-full h-32 p-4 bg-slate-50 rounded-2xl text-xs font-bold outline-none resize-none shadow-inner"></textarea>
                    <button onClick={() => saveNote(manualNoteText)} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-[10px] uppercase shadow-lg">Simpan</button>
                 </div>
              )}
           </div>
        </div>
      )}

      {/* FOOTER NAVIGATION */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-2xl border-t h-20 flex items-center justify-around px-4 pb-safe rounded-t-[2.5rem] shadow-[0_-10px_40px_rgba(0,0,0,0.05)] z-[50]">
        <NavItem active={activeTab === TabType.DASHBOARD} onClick={() => setActiveTab(TabType.DASHBOARD)} icon={<Home />} label="Home" />
        <NavItem active={activeTab === TabType.SCANNER} onClick={() => setActiveTab(TabType.SCANNER)} icon={<Camera />} label="Scanner" />
        <NavItem active={activeTab === TabType.ABSENSI} onClick={() => setActiveTab(TabType.ABSENSI)} icon={<History />} label="Log" />
        <NavItem active={activeTab === TabType.KAS} onClick={() => setActiveTab(TabType.KAS)} icon={<Wallet />} label="Kas" />
        <NavItem active={activeTab === TabType.SETTINGS} onClick={() => setActiveTab(TabType.SETTINGS)} icon={<Menu />} label="Menu" />
      </nav>

      {/* ALERTS */}
      {alert && (
        <div className={`fixed top-8 left-1/2 -translate-x-1/2 z-[3000] px-8 py-3 rounded-full shadow-2xl animate-in slide-in-from-top-10 flex items-center gap-2 ${alert.type === 'success' ? 'bg-slate-900 text-white' : 'bg-rose-600 text-white'}`}>
          <span className="text-[10px] font-black uppercase tracking-widest">{alert.message}</span>
        </div>
      )}

      {/* SIDEBAR */}
      {showSidebar && (
        <div className="fixed inset-0 z-[2000] bg-slate-900/50 backdrop-blur-sm" onClick={() => setShowSidebar(false)}>
           <div className="absolute right-0 top-0 bottom-0 w-64 bg-white p-8 animate-in slide-in-from-right duration-300 flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-10"><h2 className="text-xl font-black tracking-tighter text-slate-400">PENGATURAN</h2><button onClick={() => setShowSidebar(false)} className="p-2 text-slate-300"><X size={24}/></button></div>
              <div className="space-y-4">
                 <button onClick={() => { setShowCompanyEdit(true); setShowSidebar(false); }} className="w-full flex items-center gap-4 p-4 rounded-xl bg-slate-50 font-black text-[11px] uppercase transition-all active:bg-indigo-50"><Building size={18} className="text-indigo-600"/> Profil Perusahaan</button>
                 <button onClick={() => { setActiveTab(TabType.KARYAWAN); setShowSidebar(false); }} className="w-full flex items-center gap-4 p-4 rounded-xl bg-slate-50 font-black text-[11px] uppercase transition-all active:bg-indigo-50"><Users size={18} className="text-indigo-600"/> Database Staf</button>
                 <button onClick={() => { setActiveTab(TabType.SLIPGAJI); setShowSidebar(false); }} className="w-full flex items-center gap-4 p-4 rounded-xl bg-slate-50 font-black text-[11px] uppercase transition-all active:bg-indigo-50"><FileText size={18} className="text-indigo-600"/> Slip Gaji</button>
                 <button onClick={() => { setActiveTab(TabType.INVOICE); setShowSidebar(false); }} className="w-full flex items-center gap-4 p-4 rounded-xl bg-slate-50 font-black text-[11px] uppercase transition-all active:bg-indigo-50"><ReceiptText size={18} className="text-indigo-600"/> Invoice</button>
                 <button onClick={() => { setActiveTab(TabType.KASBON); setShowSidebar(false); }} className="w-full flex items-center gap-4 p-4 rounded-xl bg-slate-50 font-black text-[11px] uppercase transition-all active:bg-indigo-50"><Banknote size={18} className="text-indigo-600"/> Riwayat Kasbon</button>
                 
                 <div className="pt-6 mt-6 border-t border-slate-100 space-y-3">
                    <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.2em] ml-2">Sistem & Data</p>
                    <button onClick={handleExportData} className="w-full flex items-center gap-4 p-4 rounded-xl bg-indigo-50 text-indigo-700 font-black text-[11px] uppercase transition-all active:scale-95"><Download size={18}/> Full Backup</button>
                    <button onClick={() => importFileRef.current?.click()} className="w-full flex items-center gap-4 p-4 rounded-xl bg-slate-900 text-white font-black text-[11px] uppercase transition-all active:scale-95"><Upload size={18}/> Pulihkan Data</button>
                    <input type="file" ref={importFileRef} onChange={handleImportData} accept=".json" className="hidden" />
                 </div>
              </div>
              <div className="mt-auto pt-10 text-center"><p className="text-[8px] font-black text-slate-300 uppercase tracking-widest">9BA Pro v3.3 • Business Edition</p></div>
           </div>
        </div>
      )}

      {/* Area Print Tersembunyi */}
      <div id="print-area">
        {employees.map(emp => {
          const mStart = startOfMonth(currentTime); const mEnd = endOfMonth(currentTime);
          const abs = attendances.filter(a => a.karyawanId === emp.id && parseISO(a.tanggal) >= mStart && parseISO(a.tanggal) <= mEnd);
          const kbn = kasbons.filter(k => k.karyawanId === emp.id && k.status === 'Hutang' && parseISO(k.tanggal) >= mStart && parseISO(k.tanggal) <= mEnd);
          const totalKbn = kbn.reduce((s, k) => s + k.jumlah, 0);
          const hadir = abs.length; const lembur = abs.reduce((s, a) => s + (a.lembur || 0), 0);
          const total = (hadir * emp.gajiHarian) + (lembur * emp.gajiLembur) - totalKbn;

          return (
            <div key={emp.id} className="page-break p-10 bg-white" style={{ borderBottom: '1px dashed #ccc', marginBottom: '40px' }}>
               <div className="text-center mb-6">
                 <h2 className="text-xl font-black tracking-tighter uppercase leading-none mb-1">{companyConfig.name}</h2>
                 <p className="text-[10px] text-slate-500 uppercase font-bold">{companyConfig.address}</p>
                 <div className="inline-block px-3 py-1 bg-slate-100 text-slate-800 rounded-lg text-[10px] font-black uppercase mt-4">SLIP GAJI • {format(currentTime, 'MMMM yyyy')}</div>
               </div>
               <div className="space-y-4 mb-8">
                  <div className="flex justify-between border-b pb-2"><span className="text-[12px] font-black uppercase text-slate-400">Nama Staf</span><span className="text-[14px] font-black">{emp.nama}</span></div>
                  <div className="flex justify-between text-[12px] font-bold text-slate-600"><span>Gaji Pokok ({hadir} hari)</span><span>{formatIDR(hadir * emp.gajiHarian)}</span></div>
                  <div className="flex justify-between text-[12px] font-bold text-slate-600"><span>Bonus Lembur ({lembur} jam)</span><span>{formatIDR(lembur * emp.gajiLembur)}</span></div>
                  {totalKbn > 0 && <div className="flex justify-between text-[12px] font-bold text-rose-600"><span>Potongan Kasbon</span><span>-{formatIDR(totalKbn)}</span></div>}
               </div>
               <div className="bg-slate-900 p-5 rounded-2xl text-white flex justify-between items-center">
                 <span className="text-[10px] font-black uppercase opacity-60">Total Diterima</span>
                 <span className="text-xl font-black">{formatIDR(total)}</span>
               </div>
               <div className="mt-12 flex justify-end">
                 <div className="text-center w-32 border-t pt-2">
                   <p className="text-[9px] font-black uppercase">Administrasi</p>
                 </div>
               </div>
            </div>
          );
        })}
      </div>

      {/* PAYSPLIP MODAL (View Individual) */}
      {selectedPayslip && (
        <div className="fixed inset-0 z-[1700] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
           <div className="bg-white w-full max-w-xs rounded-3xl overflow-hidden shadow-2xl">
              <div className="p-8 bg-white" ref={payslipRef}>
                 <div className="text-center mb-6"><h2 className="text-xl font-black tracking-tighter uppercase leading-none mb-1">{companyConfig.name}</h2><p className="text-[8px] text-slate-400 uppercase font-bold">{companyConfig.address}</p><div className="inline-block px-3 py-1 bg-indigo-50 text-indigo-600 rounded-lg text-[9px] font-black uppercase mt-2">SLIP GAJI • {selectedPayslip.summary.periode}</div></div>
                 <div className="space-y-3 mb-6">
                    <div className="flex justify-between border-b pb-1"><span className="text-[10px] font-black uppercase text-slate-400">Nama Staf</span><span className="text-[12px] font-black">{selectedPayslip.employee.nama}</span></div>
                    <div className="flex justify-between text-[10px] font-bold text-slate-500"><span>Gaji ({selectedPayslip.summary.totalHadir} hr)</span><span>{formatIDR(selectedPayslip.summary.gajiPokok)}</span></div>
                    <div className="flex justify-between text-[10px] font-bold text-slate-500"><span>Lembur ({selectedPayslip.summary.totalLembur} jm)</span><span>{formatIDR(selectedPayslip.summary.bonusLembur)}</span></div>
                    {selectedPayslip.summary.totalKasbon > 0 && <div className="flex justify-between text-[10px] font-bold text-rose-600"><span>Potongan Kasbon</span><span>-{formatIDR(selectedPayslip.summary.totalKasbon)}</span></div>}
                 </div>
                 <div className="bg-slate-900 p-4 rounded-2xl text-white flex justify-between items-center"><span className="text-[9px] font-black uppercase opacity-60">Total Bersih</span><span className="text-base font-black">{formatIDR(selectedPayslip.summary.totalGaji)}</span></div>
              </div>
              <div className="p-4 bg-slate-50 flex gap-2"><button onClick={() => downloadPayslipAsImage(payslipRef, `Slip_${selectedPayslip.employee.nama}.jpg`)} className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-black text-[10px] uppercase shadow-lg">Simpan Gambar</button><button onClick={() => setSelectedPayslip(null)} className="flex-1 bg-white border py-3 rounded-xl font-black text-[10px] uppercase">Tutup</button></div>
           </div>
        </div>
      )}

      {/* QR MODAL */}
      {selectedQR && (
        <div className="fixed inset-0 z-[1800] bg-slate-900/90 backdrop-blur-xl flex items-center justify-center p-6" onClick={() => setSelectedQR(null)}>
           <div className="bg-white w-full max-w-xs rounded-[3rem] p-10 text-center animate-in zoom-in-95 shadow-2xl" onClick={e => e.stopPropagation()}>
              <h2 className="text-2xl font-black tracking-tighter mb-6">{selectedQR.nama}</h2>
              <div className="bg-white p-6 rounded-[2.5rem] inline-block border shadow-inner mb-8"><QRCodeSVG value={selectedQR.id} size={180} /></div>
              <button onClick={() => setSelectedQR(null)} className="w-full bg-slate-100 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest text-slate-400">Tutup</button>
           </div>
        </div>
      )}

    </div>
  );
}
