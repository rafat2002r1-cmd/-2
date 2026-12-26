// ضع رابط الدالة من Supabase هنا
const API_URL = 'https://fljqkdgdimzabvzygpyk.supabase.co/functions/v1/attendance';

const app = (() => {
  const $ = id => document.getElementById(id);
  let busy = false;

  function toast(message) {
    $('toast').textContent = message;
    $('toast').classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => $('toast').classList.remove('show'), 4000);
  }

  async function api(body) {
    const res = await fetch(API_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'خطأ في الخادم');
    return data;
  }

  async function run(work) {
    if (busy) return;
    busy = true;
    try { await work(); }
    catch (e) { toast(e.name === 'NotAllowedError' ? 'ألغيت العملية أو انتهت المهلة' : e.message); }
    busy = false;
  }

  const register = () => run(async () => {
    const enrolCode = (prompt('أدخل رمز التسجيل الذي أعطاك إياه المسؤول:') || '').trim().toUpperCase();
    if (!enrolCode) return;
    const { id, options } = await api({ step: 'register-options', enrolCode });
    const response = await SimpleWebAuthnBrowser.startRegistration({ optionsJSON: options });
    await api({ step: 'register-verify', id, response });
    toast('تم حفظ البصمة. اضغط "الدخول بالبصمة"');
  });

  // كل عملية تطلب البصمة من جديد
  const act = action => run(async () => {
    const { id, options } = await api({ step: 'auth-options' });
    const response = await SimpleWebAuthnBrowser.startAuthentication({ optionsJSON: options });
    const data = await api({ step: 'auth-verify', id, response, action });
    render(data);
    toast(action === 'in' ? 'تم تسجيل الحضور' : action === 'out' ? 'تم تسجيل الانصراف' : 'تم الدخول');
  });

  function render(data) {
    $('employeeName').textContent = data ? data.employee.name : 'غير مسجل الدخول';
    $('employeeCode').textContent = 'الكود: ' + (data ? data.employee.code : '--');
    $('statusBadge').textContent = data ? 'متحقق' : 'غير متحقق';
    $('statusText').textContent = data ? 'تم التحقق من هويتك' : 'الرجاء التحقق من البصمة للبدء';
    const body = $('historyBody');
    body.replaceChildren();
    const time = t => t ? new Date(t).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' }) : '--';
    (data?.history || []).forEach(r => {
      const row = body.insertRow();
      const hours = r.check_out
        ? ((new Date(r.check_out) - new Date(r.check_in)) / 3600000).toFixed(2) : '--';
      [r.work_date, time(r.check_in), time(r.check_out), hours, 'بصمة', r.check_out ? 'بصمة' : '--']
        .forEach(v => row.insertCell().textContent = v);
    });
    if (!body.rows.length) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 6;
      cell.textContent = data ? 'لا توجد سجلات' : 'ادخل بالبصمة لعرض سجلك';
    }
  }

  render(null);
  return {
    register, login: () => act(), checkIn: () => act('in'), checkOut: () => act('out'),
    logout: () => render(null),
  };
})();
