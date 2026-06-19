import { Edit2, Plus, RefreshCw, Save, X, AlertCircle, CheckCircle } from 'lucide-react'
import { useMemo, useState, useEffect, useRef } from 'react'

import { api } from '../api/client.js'
import { licenseStatuses, licenseTypes } from '../api/options.js'
import { EmptyState } from '../components/EmptyState.jsx'
import { StatusBadge } from '../components/StatusBadge.jsx'

const initialForm = {
  name: '',
  license_no: '',
  license_type: 'business',
  issuing_authority: '',
  owner_department: '',
  keeper: '',
  issue_date: '',
  expiry_date: '',
  reminder_days: 30,
  status: 'active',
  notes: '',
}

export function LicensePage({ licenses, reload, notify }) {
  const [form, setForm] = useState(initialForm)
  const [editingId, setEditingId] = useState(null)
  const [filters, setFilters] = useState({ search: '', status: '' })
  const [saving, setSaving] = useState(false)
  const [duplicateCheck, setDuplicateCheck] = useState({ checking: false, exists: false, license: null })
  const checkTimeoutRef = useRef(null)

  const filteredLicenses = useMemo(
    () =>
      licenses.filter((item) => {
        const keyword = filters.search.trim().toLowerCase()
        const matchKeyword =
          !keyword ||
          [item.name, item.license_no, item.issuing_authority, item.owner_department]
            .join(' ')
            .toLowerCase()
            .includes(keyword)
        const matchStatus = !filters.status || item.computed_status === filters.status || item.status === filters.status
        return matchKeyword && matchStatus
      }),
    [licenses, filters],
  )

  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    if (field === 'license_no') {
      checkDuplicate(value)
    }
  }

  const checkDuplicate = async (licenseNo) => {
    if (checkTimeoutRef.current) {
      clearTimeout(checkTimeoutRef.current)
    }
    if (!licenseNo.trim()) {
      setDuplicateCheck({ checking: false, exists: false, license: null })
      return
    }
    setDuplicateCheck({ checking: true, exists: false, license: null })
    checkTimeoutRef.current = setTimeout(async () => {
      try {
        const result = await api.checkLicenseNo(licenseNo, editingId)
        setDuplicateCheck({ checking: false, exists: result.exists, license: result.license || null })
      } catch {
        setDuplicateCheck({ checking: false, exists: false, license: null })
      }
    }, 300)
  }

  useEffect(() => {
    if (form.license_no) {
      checkDuplicate(form.license_no)
    }
  }, [editingId])

  const startEdit = (item) => {
    setEditingId(item.id)
    setForm({
      name: item.name,
      license_no: item.license_no,
      license_type: item.license_type,
      issuing_authority: item.issuing_authority,
      owner_department: item.owner_department,
      keeper: item.keeper || '',
      issue_date: item.issue_date,
      expiry_date: item.expiry_date,
      reminder_days: item.reminder_days,
      status: item.status,
      notes: item.notes || '',
    })
    setDuplicateCheck({ checking: false, exists: false, license: null })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setForm(initialForm)
    setDuplicateCheck({ checking: false, exists: false, license: null })
  }

  const submit = async (event) => {
    event.preventDefault()
    if (duplicateCheck.exists) {
      notify('证照编号已存在，请修改后再提交')
      return
    }
    setSaving(true)
    try {
      if (editingId) {
        await api.updateLicense(editingId, form)
        notify('证照已更新')
      } else {
        await api.createLicense(form)
        notify('证照已录入')
      }
      setForm(initialForm)
      setEditingId(null)
      setDuplicateCheck({ checking: false, exists: false, license: null })
      await reload()
    } catch (error) {
      let message = error.message
      try {
        const parsed = JSON.parse(message)
        if (parsed.license_no) {
          message = parsed.license_no
        } else if (parsed.detail) {
          message = parsed.detail
        }
      } catch {
        // keep original message
      }
      notify(message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page-stack">
      <div className="page-header">
        <div>
          <p className="eyebrow">License Registry</p>
          <h1>证照录入与台账</h1>
        </div>
        <button className="icon-button" type="button" onClick={reload} title="刷新">
          <RefreshCw size={18} />
        </button>
      </div>

      <div className="content-grid form-and-table">
        <form className="panel form-panel" onSubmit={submit}>
          <div className="panel-title">
            {editingId ? <Edit2 size={18} /> : <Plus size={18} />}
            <h2>{editingId ? '编辑证照' : '新增证照'}</h2>
            {editingId && (
              <button type="button" className="icon-button" onClick={cancelEdit} title="取消编辑">
                <X size={16} />
              </button>
            )}
          </div>
          <div className="form-grid">
            <Field label="证照名称" value={form.name} onChange={(value) => setField('name', value)} required />
            <div className="field-wrap">
              <Field
                label="证照编号"
                value={form.license_no}
                onChange={(value) => setField('license_no', value)}
                required
                error={duplicateCheck.exists}
              />
              {duplicateCheck.checking && (
                <div className="field-hint checking">正在校验...</div>
              )}
              {!duplicateCheck.checking && duplicateCheck.exists && duplicateCheck.license && (
                <div className="field-hint error">
                  <AlertCircle size={14} />
                  <span>
                    证照编号已存在，所属证照：「{duplicateCheck.license.name}」
                    （{duplicateCheck.license.license_type_display} · {duplicateCheck.license.owner_department}）
                  </span>
                </div>
              )}
              {!duplicateCheck.checking && !duplicateCheck.exists && form.license_no && (
                <div className="field-hint success">
                  <CheckCircle size={14} />
                  <span>证照编号可用</span>
                </div>
              )}
            </div>
            <SelectField label="证照类型" value={form.license_type} options={licenseTypes} onChange={(value) => setField('license_type', value)} />
            <Field label="发证机关" value={form.issuing_authority} onChange={(value) => setField('issuing_authority', value)} required />
            <Field label="归属部门" value={form.owner_department} onChange={(value) => setField('owner_department', value)} required />
            <Field label="保管人" value={form.keeper} onChange={(value) => setField('keeper', value)} />
            <Field label="发证日期" type="date" value={form.issue_date} onChange={(value) => setField('issue_date', value)} required />
            <Field label="到期日期" type="date" value={form.expiry_date} onChange={(value) => setField('expiry_date', value)} required />
            <Field label="提醒天数" type="number" value={form.reminder_days} onChange={(value) => setField('reminder_days', Number(value))} required />
            <SelectField label="状态" value={form.status} options={licenseStatuses} onChange={(value) => setField('status', value)} />
          </div>
          <label className="field full">
            <span>备注</span>
            <textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} />
          </label>
          <button className="primary-button" disabled={saving || duplicateCheck.exists} type="submit">
            <Save size={17} />
            <span>{saving ? '保存中' : editingId ? '保存修改' : '保存证照'}</span>
          </button>
        </form>

        <div className="panel table-panel">
          <div className="table-toolbar">
            <input placeholder="搜索名称、编号、机关、部门" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} />
            <select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
              <option value="">全部状态</option>
              {licenseStatuses.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          {filteredLicenses.length ? (
            <div className="data-table">
              <div className="table-head license-row">
                <span>证照</span>
                <span>部门</span>
                <span>到期</span>
                <span>状态</span>
                <span>操作</span>
              </div>
              {filteredLicenses.map((item) => (
                <div
                  className={`table-row license-row ${editingId === item.id ? 'editing' : ''}`}
                  key={item.id}
                >
                  <div>
                    <strong>{item.name}</strong>
                    <span>{item.license_no}</span>
                  </div>
                  <span>{item.owner_department}</span>
                  <span>{item.expiry_date}</span>
                  <StatusBadge status={item.computed_status} />
                  <span className="row-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => startEdit(item)}
                      title="编辑"
                    >
                      <Edit2 size={14} />
                    </button>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="暂无证照" description="请先录入企业证照信息。" />
          )}
        </div>
      </div>
    </section>
  )
}

function Field({ label, value, onChange, type = 'text', required = false, error = false }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span>{label}</span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} />
    </label>
  )
}

function SelectField({ label, value, options, onChange }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  )
}
