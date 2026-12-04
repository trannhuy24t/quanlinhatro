import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { getMyInvoices, getInvoice } from '../../api/invoice';
import { getPaymentQr, getPaymentsByInvoice, submitTransfer, simulateTransfer } from '../../api/payment';
import { getApiErrorMessage } from '../../api/client';
import StatusBadge from '../../components/Common/StatusBadge';
import type { InvoiceDto } from '../../types/invoice';
import type { PaymentDto } from '../../types/payment';
import { Receipt, QrCode, X, Clock, AlertTriangle, CheckCircle2, Sparkles, RefreshCw } from 'lucide-react';

const DUE_SOON_DAYS = 3;

const formatPrice = (price: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
};

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN');

// Số ngày còn lại tới hạn thanh toán, tính theo ngày (không theo giờ) — âm nghĩa là đã quá hạn.
const getDaysUntilDue = (dueDateIso: string) => {
  const due = new Date(dueDateIso);
  due.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
};

const MyInvoicesPage = () => {
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [qrInvoice, setQrInvoice] = useState<InvoiceDto | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState('');
  const [qrInfo, setQrInfo] = useState('');
  const [paymentHistory, setPaymentHistory] = useState<PaymentDto[]>([]);
  const [transactionRef, setTransactionRef] = useState('');
  const [transferMessage, setTransferMessage] = useState('');
  const [transferError, setTransferError] = useState('');
  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  // Trạng thái tự động nhận diện thanh toán (Direction 1)
  const [isAutoPaidSuccess, setIsAutoPaidSuccess] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);

  // Tự động kiểm tra (Polling) biến động số dư khi đang mở mã QR
  useEffect(() => {
    if (!qrInvoice || isAutoPaidSuccess) return;

    const interval = setInterval(async () => {
      try {
        const res = await getInvoice(qrInvoice.id);
        if (res.data.status === 'DaThanhToan') {
          setIsAutoPaidSuccess(true);
          // Cập nhật lại danh sách hóa đơn trên màn hình
          setInvoices((prev) =>
            prev.map((item) => (item.id === qrInvoice.id ? { ...item, status: 'DaThanhToan' } : item))
          );
          // Tự động đóng modal sau 3.2 giây
          setTimeout(() => {
            closeQrModal();
          }, 3200);
        }
      } catch {
        // Bỏ qua lỗi polling nếu mạng rớt tạm thời
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [qrInvoice, isAutoPaidSuccess]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await getMyInvoices();
        setInvoices(res.data);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Không tải được danh sách hóa đơn.'));
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const handleShowQr = async (invoice: InvoiceDto) => {
    setQrInvoice(invoice);
    setQrDataUrl('');
    setQrError('');
    setQrInfo('');
    setPaymentHistory([]);
    setTransactionRef('');
    setTransferMessage('');
    setTransferError('');
    setQrLoading(true);
    try {
      const [qrResult, paymentsResult] = await Promise.allSettled([
        getPaymentQr(invoice.id),
        getPaymentsByInvoice(invoice.id),
      ]);

      if (paymentsResult.status === 'fulfilled') {
        setPaymentHistory(paymentsResult.value.data);
      }

      if (qrResult.status === 'rejected') {
        setQrError(getApiErrorMessage(qrResult.reason, 'Không tạo được mã QR thanh toán.'));
      } else if (!qrResult.value.data.isAvailable || !qrResult.value.data.payload.trim()) {
        setQrInfo(qrResult.value.data.message || 'Tài khoản nhận chuyển khoản chưa được cấu hình. Vui lòng liên hệ ban quản lý.');
      } else {
        const dataUrl = await QRCode.toDataURL(qrResult.value.data.payload, { width: 280, margin: 1 });
        setQrDataUrl(dataUrl);
      }
    } catch (err) {
      setQrError(getApiErrorMessage(err, 'Không tạo được mã QR thanh toán.'));
    } finally {
      setQrLoading(false);
    }
  };

  const handleSubmitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInvoice || !transactionRef.trim()) return;
    setSubmittingTransfer(true);
    setTransferError('');
    setTransferMessage('');
    try {
      const res = await submitTransfer({ invoiceId: qrInvoice.id, amount: qrInvoice.totalAmount, transactionRef: transactionRef.trim() });
      setTransferMessage(res.data.message);
      const history = await getPaymentsByInvoice(qrInvoice.id);
      setPaymentHistory(history.data);
      setTransactionRef('');
    } catch (err) {
      setTransferError(getApiErrorMessage(err, 'Không gửi được mã giao dịch.'));
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const closeQrModal = () => {
    setQrInvoice(null);
    setQrDataUrl('');
    setQrError('');
    setQrInfo('');
    setPaymentHistory([]);
    setTransferMessage('');
    setTransferError('');
    setIsAutoPaidSuccess(false);
    setShowManualForm(false);
  };

  const handleSimulatePayment = async () => {
    if (!qrInvoice || isSimulating) return;
    setIsSimulating(true);
    try {
      await simulateTransfer(qrInvoice.id);
      // Backend kích hoạt SePay Webhook giả lập, polling trong 1-2s sẽ chuyển sang trạng thái thành công!
    } catch (err) {
      alert(getApiErrorMessage(err, 'Lỗi mô phỏng chuyển khoản.'));
    } finally {
      setIsSimulating(false);
    }
  };

  const dueSoonCount = invoices.filter(
    (inv) => inv.status === 'ChuaThanhToan' && getDaysUntilDue(inv.dueDate) >= 0 && getDaysUntilDue(inv.dueDate) <= DUE_SOON_DAYS
  ).length;

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-8">
        <span className="text-orange-500 text-xs font-black uppercase tracking-wider block mb-1">
          Tài khoản của tôi
        </span>
        <h1 className="text-3xl font-black text-white tracking-tight uppercase">Hóa đơn của tôi</h1>
      </div>

      {loading && (
        <div className="min-h-[30vh] flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-semibold p-6 rounded-2xl text-center">
          {error}
        </div>
      )}

      {!loading && !error && dueSoonCount > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold p-4 rounded-xl mb-6 flex items-center gap-2">
          <AlertTriangle size={16} className="shrink-0" />
          Bạn có {dueSoonCount} hóa đơn sắp đến hạn thanh toán trong {DUE_SOON_DAYS} ngày tới.
        </div>
      )}

      {!loading && !error && invoices.length === 0 && (
        <div className="text-center py-20 bg-slate-900/20 border border-dashed border-slate-800 rounded-3xl">
          <Receipt className="w-10 h-10 text-slate-700 mx-auto mb-3" />
          <p className="text-slate-400 font-medium text-lg">Bạn chưa có hóa đơn nào.</p>
        </div>
      )}

      {!loading && !error && invoices.length > 0 && (
        <div className="space-y-4">
          {invoices.map((inv) => {
            const daysUntilDue = getDaysUntilDue(inv.dueDate);
            const isDueSoon = inv.status === 'ChuaThanhToan' && daysUntilDue >= 0 && daysUntilDue <= DUE_SOON_DAYS;
            // Hóa đơn cũ (tạo trước khi lưu chỉ số) không có dữ liệu này — chỉ hiện khi có thật,
            // tránh hiện nhầm "0 → 0" cho hóa đơn đã tạo từ trước.
            const hasElectricReadings = inv.electricNewReading > 0 || inv.electricOldReading > 0;
            const hasWaterReadings = inv.waterNewReading > 0 || inv.waterOldReading > 0;
            const otherItems = inv.items.filter((item) => {
              if (item.itemName === 'Tiền điện' && hasElectricReadings) return false;
              if (item.itemName === 'Tiền nước' && hasWaterReadings) return false;
              return true;
            });

            return (
              <div
                key={inv.id}
                id={`invoice-${inv.id}`}
                className={`bg-slate-900 p-5 sm:p-6 rounded-2xl border ${isDueSoon ? 'border-amber-500/40 ring-1 ring-amber-500/10' : 'border-slate-850'
                  }`}
              >
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <h4 className="font-bold text-white text-sm sm:text-base">
                        Phòng {inv.roomNumber} — Kỳ {inv.month}/{inv.year}
                      </h4>
                      <StatusBadge entity="invoiceType" value={inv.type} />
                      <StatusBadge entity="invoiceStatus" value={inv.status} />
                      {isDueSoon && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded border bg-amber-500/10 text-amber-400 border-amber-500/20">
                          <Clock size={10} /> {daysUntilDue === 0 ? 'Đến hạn hôm nay' : `Sắp đến hạn — còn ${daysUntilDue} ngày`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 font-medium">Hạn thanh toán: {formatDate(inv.dueDate)}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block font-semibold">Tổng tiền</span>
                      <span className="text-lg font-extrabold text-orange-500">{formatPrice(inv.totalAmount)}</span>
                    </div>
                    {(inv.status === 'ChuaThanhToan' || inv.status === 'QuaHan') && (
                      <button
                        onClick={() => handleShowQr(inv)}
                        className="bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                      >
                        <QrCode size={14} /> Thanh toán QR
                      </button>
                    )}
                  </div>
                </div>

                {(hasElectricReadings || hasWaterReadings) && (
                  <div className="mt-4 pt-4 border-t border-slate-850 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {hasElectricReadings && (
                      <div className="text-xs bg-slate-950/50 rounded-xl p-3 border border-slate-850">
                        <span className="text-slate-500 block mb-1">Tiền điện</span>
                        <span className="text-slate-400">
                          Chỉ số {inv.electricOldReading} → {inv.electricNewReading} ({inv.electricUsage} kWh) × {formatPrice(inv.electricUnitPrice)}
                        </span>
                        <div className="text-slate-200 font-bold mt-1">{formatPrice(inv.electricUsage * inv.electricUnitPrice)}</div>
                      </div>
                    )}
                    {hasWaterReadings && (
                      <div className="text-xs bg-slate-950/50 rounded-xl p-3 border border-slate-850">
                        <span className="text-slate-500 block mb-1">Tiền nước</span>
                        <span className="text-slate-400">
                          Chỉ số {inv.waterOldReading} → {inv.waterNewReading} ({inv.waterUsage} m³) × {formatPrice(inv.waterUnitPrice)}
                        </span>
                        <div className="text-slate-200 font-bold mt-1">{formatPrice(inv.waterUsage * inv.waterUnitPrice)}</div>
                      </div>
                    )}
                  </div>
                )}

                {otherItems.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-850 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {otherItems.map((item, idx) => (
                      <div key={idx} className="text-xs">
                        <span className="text-slate-500 block">{item.itemName}</span>
                        <span className="text-slate-300 font-semibold">{formatPrice(item.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal QR */}
      {qrInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeQrModal} />
          <div className="relative bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm p-6 sm:p-8 shadow-2xl animate-scale-up text-center">
            <button onClick={closeQrModal} className="absolute top-4 right-4 p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer">
              <X size={20} />
            </button>

            <h3 className="font-bold text-lg text-white uppercase tracking-wide mb-1">Thanh toán hóa đơn</h3>
            <p className="text-xs text-slate-500 mb-6">
              Hóa đơn kỳ {qrInvoice.month}/{qrInvoice.year} — {formatPrice(qrInvoice.totalAmount)}
            </p>

            {/* TRƯỜNG HỢP: TỰ ĐỘNG NHẬN DIỆN THANH TOÁN THÀNH CÔNG (DIRECTION 1) */}
            {isAutoPaidSuccess ? (
              <div className="py-6 space-y-4 animate-scale-up">
                <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 animate-bounce" />
                </div>
                <div>
                  <span className="text-[10px] font-bold tracking-widest text-emerald-400 uppercase bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                    Ngân hàng xác nhận
                  </span>
                  <h3 className="text-xl font-black text-white mt-2">THANH TOÁN THÀNH CÔNG!</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Hệ thống đã tự động đối soát và ghi nhận chuyển khoản cho hóa đơn kỳ {qrInvoice.month}/{qrInvoice.year}.
                  </p>
                </div>
                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-xs text-left space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Số tiền:</span>
                    <strong className="text-emerald-400 font-bold text-sm">{formatPrice(qrInvoice.totalAmount)}</strong>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Trạng thái:</span>
                    <span className="text-white font-semibold">Đã thanh toán (Hoàn tất)</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 italic">Cửa sổ sẽ tự động đóng sau giây lát...</p>
              </div>
            ) : (
              <>
                {qrLoading && (
                  <div className="py-10 flex items-center justify-center">
                    <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                )}

                {qrError && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-semibold p-3 rounded-xl mb-4">
                    {qrError}
                  </div>
                )}

                {qrInfo && (
                  <div className="bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold p-3 rounded-xl mb-4">
                    {qrInfo}
                  </div>
                )}

                {qrDataUrl && !qrLoading && (
                  <>
                    <div className="bg-white p-4 rounded-2xl inline-block mb-3 shadow-md">
                      <img src={qrDataUrl} alt="Mã QR thanh toán" className="w-full max-w-[230px]" />
                    </div>

                    {qrInvoice.items && qrInvoice.items.length > 0 && (
                      <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 mb-3 text-left space-y-1.5 text-xs">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                          Chi tiết các khoản thu
                        </div>
                        {qrInvoice.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between text-slate-300">
                            <span>• {it.itemName}:</span>
                            <span className="font-semibold text-white">{formatPrice(it.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Thanh trạng thái tự động chờ tiền vào */}
                    <div className="flex items-center justify-center gap-2 text-xs text-blue-400 bg-blue-500/10 border border-blue-500/20 py-2.5 px-3 rounded-xl mb-3 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping inline-block" />
                      <span>Đang chờ nhận chuyển khoản tự động từ ngân hàng...</span>
                    </div>

                    <p className="text-[11px] text-slate-400 leading-relaxed mb-4">
                      Quét mã VietQR trên ứng dụng ngân hàng. Sau khi chuyển tiền, hệ thống sẽ <strong>tự động nhận biết và gạch nợ</strong> ngay tức thì.
                    </p>

                    {/* Nút giả lập chuyển tiền (Dành cho Dev & Demo tính năng tự động nhận diện) */}
                    <div className="pt-2 pb-1 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={handleSimulatePayment}
                        disabled={isSimulating}
                        className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600/20 to-purple-600/20 hover:from-blue-600/30 hover:to-purple-600/30 border border-blue-500/30 text-blue-300 font-bold py-2.5 px-3 rounded-xl text-xs transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                        title="Bấm để kích hoạt Webhook giả lập chuyển khoản thành công"
                      >
                        <Sparkles size={14} className="text-amber-400" />
                        <span>{isSimulating ? 'Đang gửi giao dịch...' : '⚡ Giả lập chuyển khoản ngay (Test tự động)'}</span>
                      </button>
                    </div>
                  </>
                )}

                {!qrLoading && (paymentHistory.some((payment) => payment.status === 'ChoXacNhan') ? (
                  <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-left text-xs text-amber-300">
                    Giao dịch đã gửi và đang chờ ban quản lý xác nhận.
                  </div>
                ) : (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => setShowManualForm(!showManualForm)}
                      className="text-[11px] text-slate-500 hover:text-slate-300 underline transition-colors cursor-pointer block mx-auto mb-2"
                    >
                      {showManualForm ? 'Ẩn nhập mã thủ công' : 'Hoặc nhập mã giao dịch thủ công (dự phòng)'}
                    </button>

                    {showManualForm && (
                      <form onSubmit={handleSubmitTransfer} className="mt-2 space-y-3 text-left pt-2 border-t border-slate-800">
                        <label className="block text-xs font-semibold text-slate-400">
                          Mã giao dịch trên biên lai ngân hàng
                          <input
                            required
                            maxLength={100}
                            value={transactionRef}
                            onChange={(e) => setTransactionRef(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-orange-500"
                            placeholder="VD: FT... hoặc mã tham chiếu"
                          />
                        </label>
                        {transferError && <p className="text-xs text-red-400">{transferError}</p>}
                        {transferMessage && <p className="text-xs text-green-400">{transferMessage}</p>}
                        <button
                          type="submit"
                          disabled={submittingTransfer}
                          className="w-full rounded-xl bg-orange-500 hover:bg-orange-600 py-2.5 text-xs font-bold text-white disabled:opacity-50 transition-colors"
                        >
                          {submittingTransfer ? 'Đang gửi...' : 'Gửi mã xác nhận thủ công'}
                        </button>
                      </form>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MyInvoicesPage;
