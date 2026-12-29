import React, { useEffect, useState } from 'react';
import { getInvoices, reviewInvoice, uploadInvoice } from './api';

const money = (value, currency = 'INR') => {
  if (value == null) return '—';
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: currency || 'INR' }).format(value); }
  catch { return `${currency || ''} ${value}`.trim(); }
};

function App() {
  const [invoices, setInvoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function refresh(preferredId) {
    const rows = await getInvoices();
    setInvoices(rows);
    const next = rows.find(x => x._id === preferredId) || rows.find(x => x._id === selected?._id) || rows[0] || null;
    setSelected(next);
  }

  useEffect(() => { refresh().catch(e => setError(e.message)); }, []);

  async function handleUpload(event) {
    event.preventDefault();
    if (!file) return;
    const uploadForm = event.currentTarget;
    setBusy(true); setError(''); setMessage('');
    try {
      const created = await uploadInvoice(file);
      await refresh(created._id);
      setFile(null);
      uploadForm.reset();
      setMessage(created.status === 'needs_review'
        ? 'Extraction complete. Please review the extracted fields and dates.'
        : 'Extraction complete and passed the automatic checks.');
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'Upload failed');
    } finally { setBusy(false); }
  }

  async function handleReview(action) {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      const fields = {
        documentType: selected.documentType,
        vendor: selected.vendor,
        invoiceNumber: selected.invoiceNumber,
        invoiceDate: selected.invoiceDate,
        dueDate: selected.dueDate,
        transactionDate: selected.transactionDate,
        billingPeriodStart: selected.billingPeriodStart,
        billingPeriodEnd: selected.billingPeriodEnd,
        taxId: selected.taxId,
        currency: selected.currency,
        paymentMethod: selected.paymentMethod,
        subtotal: selected.subtotal,
        tax: selected.tax,
        total: selected.total,
        lineItems: selected.lineItems
      };
      const updated = await reviewInvoice(selected._id, { action, fields, reviewNote: 'Reviewed in the dashboard' });
      await refresh(updated._id);
      setMessage(`Document ${action}d.`);
    } catch (e) { setError(e.response?.data?.message || e.message); }
    finally { setBusy(false); }
  }

  function updateField(key, value) {
    setSelected(current => ({ ...current, [key]: value }));
  }

  function updateItem(index, key, value) {
    setSelected(current => ({
      ...current,
      lineItems: current.lineItems.map((item, i) => i === index
        ? { ...item, [key]: ['quantity', 'unitPrice', 'amount'].includes(key) ? (value === '' ? null : Number(value)) : value }
        : item)
    }));
  }

  const currentEvidence = selected?.evidence || [];

  return <main className="shell">
    <header className="topbar">
      <div><div className="eyebrow">FINANCE WORKFLOW</div><h1>Invoice & Receipt Extractor</h1>
        <p>Extract, validate and review documents with AI assistance.</p></div>
      <span className="tech">MERN + Gemini</span>
    </header>

    <section className="upload panel">
      <div><h2>Upload a document</h2><p>Choose a JPG, PNG, WEBP or PDF (max size configured on backend).</p></div>
      <form onSubmit={handleUpload}>
        <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={e => setFile(e.target.files?.[0] || null)} />
        <button disabled={!file || busy}>{busy ? 'Extracting…' : 'Extract details'}</button>
      </form>
    </section>

    {error && <div className="alert error">{error}</div>}
    {message && <div className="alert success">{message}</div>}

    <div className="layout">
      <aside className="panel list-panel">
        <div className="section-head"><h2>Documents</h2><span>{invoices.length}</span></div>
        {invoices.length === 0 && <p className="muted">Your uploaded documents will appear here.</p>}
        {invoices.map(item => <button className={`document ${selected?._id === item._id ? 'active' : ''}`} key={item._id} onClick={() => setSelected(item)}>
          <strong>{item.vendor || item.originalName}</strong>
          <small>{item.invoiceNumber || 'No invoice number'} · {item.invoiceDate || item.transactionDate || 'No date'}</small>
          <span className={`status ${item.status}`}>{item.status.replace('_', ' ')}</span>
        </button>)}
      </aside>

      <section className="panel detail-panel">
        {!selected ? <div className="empty"><h2>No document selected</h2><p>Upload a bill to start the extraction workflow.</p></div> : <>
          <div className="section-head"><div><div className="eyebrow">EXTRACTION RESULT</div><h2>{selected.vendor || selected.originalName}</h2><p className="muted">{selected.documentType || 'Document type not identified'}</p></div>
            <span className={`status ${selected.status}`}>{selected.status.replace('_', ' ')}</span></div>
          <div className="confidence"><span>Model confidence</span><strong>{Math.round((selected.confidence || 0) * 100)}%</strong></div>

          <h3>Document details</h3>
          <div className="fields">
            <Field label="Vendor" value={selected.vendor} onChange={v => updateField('vendor', v)} />
            <Field label="Document type" value={selected.documentType} onChange={v => updateField('documentType', v)} />
            <Field label="Invoice / receipt number" value={selected.invoiceNumber} onChange={v => updateField('invoiceNumber', v)} />
            <Field label="Invoice / issue date" value={selected.invoiceDate} onChange={v => updateField('invoiceDate', v)} />
            <Field label="Due date" value={selected.dueDate} onChange={v => updateField('dueDate', v)} />
            <Field label="Transaction / purchase date" value={selected.transactionDate} onChange={v => updateField('transactionDate', v)} />
            <Field label="Billing period start" value={selected.billingPeriodStart} onChange={v => updateField('billingPeriodStart', v)} />
            <Field label="Billing period end" value={selected.billingPeriodEnd} onChange={v => updateField('billingPeriodEnd', v)} />
            <Field label="Tax ID / GSTIN" value={selected.taxId} onChange={v => updateField('taxId', v)} />
            <Field label="Payment method" value={selected.paymentMethod} onChange={v => updateField('paymentMethod', v)} />
            <Field label="Subtotal" value={selected.subtotal} type="number" onChange={v => updateField('subtotal', v === '' ? null : Number(v))} />
            <Field label="Tax" value={selected.tax} type="number" onChange={v => updateField('tax', v === '' ? null : Number(v))} />
            <Field label="Total" value={selected.total} type="number" onChange={v => updateField('total', v === '' ? null : Number(v))} />
            <Field label="Currency" value={selected.currency} onChange={v => updateField('currency', v)} />
          </div>

          <h3>Line items</h3>
          <p className="muted">Dates are associated with individual rows when the document provides them. A blank date means none could be confidently identified.</p>
          <div className="table-wrap"><table><thead><tr><th>Description</th><th>Date</th><th>Date type</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
            <tbody>{(selected.lineItems || []).map((item, i) => <tr key={i}>
              <td><input aria-label={`Line item ${i + 1} description`} value={item.description || ''} onChange={e => updateItem(i, 'description', e.target.value)} /></td>
              <td><input aria-label={`Line item ${i + 1} date`} type="text" placeholder="YYYY-MM-DD or printed date" value={item.date || ''} onChange={e => updateItem(i, 'date', e.target.value)} /></td>
              <td><input aria-label={`Line item ${i + 1} date type`} value={item.dateType || ''} placeholder="e.g. service_date" onChange={e => updateItem(i, 'dateType', e.target.value)} /></td>
              <td><input aria-label={`Line item ${i + 1} quantity`} type="number" value={item.quantity ?? ''} onChange={e => updateItem(i, 'quantity', e.target.value)} /></td>
              <td><input aria-label={`Line item ${i + 1} unit price`} type="number" step="any" value={item.unitPrice ?? ''} onChange={e => updateItem(i, 'unitPrice', e.target.value)} /></td>
              <td><input aria-label={`Line item ${i + 1} amount`} type="number" step="any" value={item.amount ?? ''} onChange={e => updateItem(i, 'amount', e.target.value)} /></td>
            </tr>)}</tbody></table></div>

          <h3>Totals</h3>
          <div className="totals"><div><span>Subtotal</span><strong>{money(selected.subtotal, selected.currency)}</strong></div><div><span>Tax</span><strong>{money(selected.tax, selected.currency)}</strong></div><div><span>Total</span><strong>{money(selected.total, selected.currency)}</strong></div></div>

          <h3>Validation checks</h3>
          <div className="checks">{(selected.validation?.checks || []).map((check, i) =>
            <div className="check" key={i}><b className={check.passed ? 'pass' : 'fail'}>{check.passed ? '✓' : '!'}</b><div><strong>{check.name}</strong><small>{check.message}</small></div></div>)}</div>

          <h3>Evidence from the page</h3>
          <p className="muted">These are approximate regions returned by Gemini, not pixel-perfect OCR coordinates.</p>
          <div className="evidence">{currentEvidence.map((ev, i) => <div key={i}><strong>{ev.field}</strong><small>“{ev.quote}” · page {ev.page}</small>{ev.box && <small>Region: x {ev.box.x}, y {ev.box.y}, w {ev.box.width}, h {ev.box.height} (0–1000)</small>}</div>)}</div>

          {selected.status === 'needs_review' && <div className="review-actions"><button disabled={busy} onClick={() => handleReview('approve')}>Approve reviewed data</button><button className="secondary" disabled={busy} onClick={() => handleReview('reject')}>Reject document</button></div>}
        </>}
      </section>
    </div>
    <footer>Prototype only · Always verify extracted financial data before using it for accounting.</footer>
  </main>;
}

function Field({ label, value, onChange, type = 'text' }) {
  return <label className="field"><span>{label}</span><input type={type} step={type === 'number' ? 'any' : undefined} value={value ?? ''} onChange={e => onChange(e.target.value)} /></label>;
}

export default App;
