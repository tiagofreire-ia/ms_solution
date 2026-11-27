// assets/js/modules/reports.js
// Módulo de Exportação de Backup da Agenda em PDF + Gerador de Comprovante do Cliente (Card PNG + Nota OS em PDF)
const ReportsModule = (function() {
  let currentVoucherApt = null;

  function formatBrDate(dateKey) {
    if (!dateKey) return '';
    const parts = String(dateKey).split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateKey;
  }

  function formatCurrency(val) {
    const num = Number(val) || 0;
    if (num <= 0) return 'Diagnóstico / Cortesia';
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function getProtocolCode(apt) {
    const numPart = String(apt.id || '').replace(/\D/g, '').slice(-4).padStart(4, '0') || '2026';
    return `MS-${new Date().getFullYear()}-${numPart}`;
  }

  // =========================================================================
  // 1. EXPORTAR BACKUP / RELATÓRIO COMPLETO DA AGENDA EM PDF
  // =========================================================================
  function exportScheduleBackupPdf(state) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      if (typeof window.showToast === 'function') {
        window.showToast('Biblioteca PDF carregando... Tente novamente em instantes.');
      }
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const all = [...(state.appointments || [])].sort((a, b) => {
      const c = String(a.dateKey || '').localeCompare(String(b.dateKey || ''));
      return c !== 0 ? c : String(a.timeSlot || '').localeCompare(String(b.timeSlot || ''));
    });

    const todayBr = formatBrDate(StorageManager.getTodayKey());
    const nowTime = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    // Cabeçalho Institucional Escuro MS Soluções
    doc.setFillColor(6, 13, 22);
    doc.rect(0, 0, 297, 32, 'F');

    doc.setTextColor(6, 182, 212);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('MS SOLUCOES EM SEGURANCA INTEGRADA', 14, 14);

    doc.setTextColor(241, 245, 249);
    doc.setFontSize(10);
    doc.text('BACKUP EXECUTIVO E RELATORIO GERAL DA AGENDA OPERACIONAL (BRASILIA / DF)', 14, 21);

    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Emitido em: ${todayBr} as ${nowTime}  |  Responsavel: ${state.settings?.ownerName || 'Administrador MS'}`, 14, 27);

    // Resumo de Indicadores
    const totalCount = all.length;
    const scheduledCount = all.filter(a => a.status === 'scheduled' || a.status === 'in_progress').length;
    const completedCount = all.filter(a => a.status === 'completed').length;
    const totalRevenue = all
      .filter(a => a.status !== 'cancelled')
      .reduce((acc, item) => acc + (Number(item.price) || 0), 0);

    doc.setFillColor(241, 245, 249);
    doc.roundedRect(14, 36, 269, 14, 2, 2, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(`Total de Registros: ${totalCount}`, 20, 44.5);
    doc.text(`Pendentes / Em Campo: ${scheduledCount}`, 82, 44.5);
    doc.text(`Concluidos: ${completedCount}`, 152, 44.5);
    doc.text(`Volume Financeiro / Orcamentos: ${totalRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`, 202, 44.5);

    // Tabela de Agendamentos
    const rows = all.map(apt => {
      const statusMeta = APP_CONSTANTS.STATUS_META[apt.status] || { label: apt.status };
      const clientInfo = apt.contactName ? `${apt.clientName}\n(${apt.contactName} ${apt.phone || ''})` : apt.clientName;
      const locationInfo = apt.address ? `${apt.regionDf}\n${apt.address}` : (apt.regionDf || 'DF');
      return [
        `${formatBrDate(apt.dateKey)} ${apt.timeSlot || ''}`,
        clientInfo,
        locationInfo,
        apt.serviceType || '',
        apt.technician || 'Equipe MS',
        formatCurrency(apt.price),
        statusMeta.label
      ];
    });

    if (typeof doc.autoTable === 'function') {
      doc.autoTable({
        startY: 54,
        head: [['Data / Hora', 'Condominio / Cliente', 'Regiao (RA) / Endereco', 'Servico Tecnico', 'Equipe / Tecnico', 'Valor', 'Status']],
        body: rows.length > 0 ? rows : [['-', 'Nenhum agendamento cadastrado', '-', '-', '-', '-', '-']],
        styles: {
          fontSize: 8,
          cellPadding: 2.8,
          textColor: [15, 23, 42],
          lineColor: [226, 232, 240],
          lineWidth: 0.1
        },
        headStyles: {
          fillColor: [8, 145, 178],
          textColor: [255, 255, 255],
          fontStyle: 'bold'
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        margin: { left: 14, right: 14 }
      });
    }

    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `MS Solucoes em Seguranca Integrada • Central NOC 24/7 • Brasilia - DF • Pagina ${i} de ${pageCount}`,
        14,
        203
      );
    }

    const fileName = `ms-solucoes-backup-agenda-${StorageManager.getTodayKey()}.pdf`;
    doc.save(fileName);
    AudioService.playSuccessSound();
    if (typeof window.showToast === 'function') {
      window.showToast('Backup da Agenda em PDF baixado com sucesso! 📄');
    }
  }

  // =========================================================================
  // 2. DESENHAR CARD VISUAL DE CONFIRMAÇÃO (PNG ALTA RESOLUÇÃO VIA CANVAS)
  // =========================================================================
  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text || '').split(' ');
    let line = '';
    let curY = y;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        ctx.fillText(line.trim(), x, curY);
        line = words[n] + ' ';
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), x, curY);
    return curY + lineHeight;
  }

  function renderVoucherCanvas(apt) {
    const canvas = document.getElementById('client-voucher-canvas');
    if (!canvas || !apt) return null;

    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1280;
    canvas.width = W;
    canvas.height = H;

    // Fundo Gradiente Dark Premium MS Soluções
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#050c15');
    bgGrad.addColorStop(0.5, '#0a1727');
    bgGrad.addColorStop(1, '#06101b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Brilho radial superior ciano/esmeralda
    const glow = ctx.createRadialGradient(W * 0.8, 120, 30, W * 0.8, 120, 480);
    glow.addColorStop(0, 'rgba(6, 182, 212, 0.22)');
    glow.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Moldura Externa do Card
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    // Faixa de Topo Identidade MS Soluções
    ctx.fillStyle = 'rgba(14, 116, 144, 0.22)';
    ctx.fillRect(44, 44, W - 88, 155);

    // Escudo Ícone
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(125, 122, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#041019';
    ctx.font = '900 36px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MS', 125, 135);

    // Título Empresa
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MS SOLUÇÕES EM SEGURANÇA', 192, 114);

    ctx.fillStyle = '#22d3ee';
    ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PORTARIA REMOTA • MONITORAMENTO CFTV 24H • CONTROLE DE ACESSO', 192, 148);

    // Badge de Protocolo e Status
    const protocol = getProtocolCode(apt);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.fillRect(82, 235, W - 164, 78);
    ctx.strokeRect(82, 235, W - 164, 78);

    ctx.fillStyle = '#34d399';
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('✓ COMPROVANTE DE AGENDAMENTO TÉCNICO', 112, 283);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`PROTOCOLO: #${protocol}`, W - 112, 283);

    // Bloco Data e Horário em Destaque
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f2236';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(82, 345, (W - 188) / 2, 145);
    ctx.strokeRect(82, 345, (W - 188) / 2, 145);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DATA AGENDADA', 112, 392);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(formatBrDate(apt.dateKey), 112, 452);

    const col2X = 82 + (W - 188) / 2 + 24;
    ctx.fillStyle = '#0f2236';
    ctx.fillRect(col2X, 345, (W - 188) / 2, 145);
    ctx.strokeRect(col2X, 345, (W - 188) / 2, 145);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('HORÁRIO PREVISTO', col2X + 30, 392);
    ctx.fillStyle = '#22d3ee';
    ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${apt.timeSlot || '09:00'} (${apt.durationMin || 60} min)`, col2X + 30, 452);

    // Bloco Dados do Cliente & Serviço
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(82, 520, W - 164, 520);
    ctx.strokeRect(82, 520, W - 164, 520);

    const drawField = (label, value, yPos, highlightColor = '#ffffff') => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(label.toUpperCase(), 116, yPos);
      ctx.fillStyle = highlightColor;
      ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
      return wrapCanvasText(ctx, value || '-', 116, yPos + 38, W - 232, 36);
    };

    let curY = 572;
    curY = drawField('Condomínio / Empresa / Cliente', apt.clientName, curY, '#ffffff') + 22;
    curY = drawField('Síndico / Responsável & Região (DF)', `${apt.contactName || 'Administração'}  •  📍 ${apt.regionDf || 'Brasília - DF'}`, curY, '#e2e8f0') + 22;
    if (apt.address) {
      curY = drawField('Endereço de Atendimento', apt.address, curY, '#cbd5e1') + 22;
    }
    curY = drawField('Serviço Técnico Autorizado', apt.serviceType, curY, '#22d3ee') + 22;
    drawField('Equipe / Técnico Designado & Orçamento', `${apt.technician || 'Equipe Técnica MS'}  •  ${formatCurrency(apt.price)}`, curY, '#34d399');

    // Rodapé de Segurança Condominial
    ctx.fillStyle = 'rgba(6, 182, 212, 0.12)';
    ctx.fillRect(82, 1072, W - 164, 125);

    ctx.fillStyle = '#22d3ee';
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('🛡️ SEGURANÇA NA PORTARIA & IDENTIFICAÇÃO TÉCNICA', 112, 1118);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Nossa equipe técnica comparecerá devidamente uniformizada e identificada.', 112, 1152);
    ctx.fillText('Central de Operações NOC 24/7 Brasília - DF • WhatsApp: (61) 99999-9999', 112, 1180);

    return canvas;
  }

  // =========================================================================
  // 3. MODAL DE COMPROVANTE DO CLIENTE (ABRIR, COMPARTILHAR, COPIAR, BAIXAR)
  // =========================================================================
  function openClientVoucherModal(state, aptId) {
    const apt = (state.appointments || []).find(a => a.id === aptId);
    if (!apt) return;
    currentVoucherApt = apt;

    const modal = document.getElementById('client-voucher-modal');
    if (!modal) return;
    modal.classList.remove('hidden');

    setTimeout(() => {
      renderVoucherCanvas(apt);
    }, 30);
  }

  function closeClientVoucherModal() {
    const modal = document.getElementById('client-voucher-modal');
    if (modal) modal.classList.add('hidden');
    currentVoucherApt = null;
  }

  function downloadVoucherPng() {
    if (!currentVoucherApt) return;
    const canvas = renderVoucherCanvas(currentVoucherApt);
    if (!canvas) return;

    const link = document.createElement('a');
    const slug = String(currentVoucherApt.clientName || 'cliente').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `comprovante-ms-solucoes-${slug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    AudioService.playSuccessSound();
    if (typeof window.showToast === 'function') {
      window.showToast('Card de Confirmação (.PNG) baixado! 🖼️');
    }
  }

  async function copyVoucherImageAndOpenWhatsApp() {
    if (!currentVoucherApt) return;
    const canvas = renderVoucherCanvas(currentVoucherApt);
    if (!canvas) return;

    try {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (navigator.clipboard && window.ClipboardItem && blob) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        AudioService.playSuccessSound();
        if (typeof window.showToast === 'function') {
          window.showToast('Imagem copiada! No WhatsApp do cliente, pressione Ctrl+V para colar o Card! 📋');
        }
      } else {
        downloadVoucherPng();
      }
    } catch (e) {
      downloadVoucherPng();
    }
  }

  async function shareVoucherViaWhatsApp(state) {
    if (!currentVoucherApt) return;
    const apt = currentVoucherApt;
    const canvas = renderVoucherCanvas(apt);
    if (!canvas) return;

    const caption = APP_CONSTANTS.buildWhatsAppMessage('confirm', apt);

    try {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      const file = new File([blob], `agendamento-ms-solucoes.png`, { type: 'image/png' });

      // Em celulares (Android/iOS PWA), compartilha a imagem PNG nativa + texto direto no WhatsApp
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Agendamento MS Soluções • ${apt.clientName}`,
          text: caption,
          files: [file]
        });
        AudioService.playSuccessSound();
        return;
      }
    } catch (e) {}

    // Em computadores (Desktop), copia a imagem para o Clipboard e abre a conversa do WhatsApp
    await copyVoucherImageAndOpenWhatsApp();
    AppointmentsModule.sendWhatsAppToClient(state, apt.id, 'confirm');
  }

  // =========================================================================
  // 4. GERAR NOTA / ORDEM DE VISITA TÉCNICA INDIVIDUAL EM PDF PARA O CLIENTE
  // =========================================================================
  function downloadClientOrderPdf() {
    if (!currentVoucherApt) return;
    if (!window.jspdf || !window.jspdf.jsPDF) {
      if (typeof window.showToast === 'function') {
        window.showToast('Carregando gerador de PDF...');
      }
      return;
    }

    const apt = currentVoucherApt;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const protocol = getProtocolCode(apt);

    // Topo escuro MS Soluções
    doc.setFillColor(6, 13, 22);
    doc.rect(0, 0, 210, 38, 'F');

    doc.setTextColor(6, 182, 212);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('MS SOLUCOES EM SEGURANCA INTEGRADA', 15, 16);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.text('NOTA DE AGENDAMENTO E ORDEM DE VISITA TECNICA', 15, 24);

    doc.setTextColor(52, 211, 153);
    doc.setFontSize(9.5);
    doc.text(`PROTOCOLO OFICIAL: #${protocol}   |   CENTRAL NOC 24/7 BRASILIA - DF`, 15, 31);

    // Quadro de Data e Hora
    doc.setFillColor(240, 249, 255);
    doc.setDrawColor(6, 182, 212);
    doc.roundedRect(15, 45, 180, 22, 3, 3, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text(`DATA AGENDADA: ${formatBrDate(apt.dateKey)}`, 22, 54);
    doc.text(`HORARIO: ${apt.timeSlot || '09:00'} (Duracao estimada: ${apt.durationMin || 60} min)`, 22, 61);

    // Dados do Condomínio / Cliente
    doc.setFontSize(11);
    doc.setTextColor(8, 145, 178);
    doc.text('1. IDENTIFICACAO DO CONDOMINIO / EMPRESA', 15, 78);
    doc.line(15, 80, 195, 80);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Cliente / Condominio:', 15, 88);
    doc.setFont('helvetica', 'normal');
    doc.text(String(apt.clientName || '-'), 60, 88);

    doc.setFont('helvetica', 'bold');
    doc.text('Sindico / Responsavel:', 15, 96);
    doc.setFont('helvetica', 'normal');
    doc.text(`${apt.contactName || '-'}  ${apt.phone ? '(' + apt.phone + ')' : ''}`, 60, 96);

    doc.setFont('helvetica', 'bold');
    doc.text('Regiao / Endereco:', 15, 104);
    doc.setFont('helvetica', 'normal');
    doc.text(`${apt.regionDf || 'Brasilia - DF'} - ${apt.address || 'Conforme cadastro'}`, 60, 104);

    // Dados do Serviço Técnico
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(8, 145, 178);
    doc.text('2. ESCOPO DO SERVICO TECNICO AGENDADO', 15, 118);
    doc.line(15, 120, 195, 120);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text('Modalidade:', 15, 128);
    doc.setFont('helvetica', 'normal');
    doc.text(String(apt.serviceType || '-'), 60, 128);

    doc.setFont('helvetica', 'bold');
    doc.text('Equipe / Tecnico:', 15, 136);
    doc.setFont('helvetica', 'normal');
    doc.text(String(apt.technician || 'Equipe Tecnica MS Solucoes'), 60, 136);

    doc.setFont('helvetica', 'bold');
    doc.text('Valor / Orcamento:', 15, 144);
    doc.setFont('helvetica', 'normal');
    doc.text(formatCurrency(apt.price), 60, 144);

    doc.setFont('helvetica', 'bold');
    doc.text('Observacoes Tecnicas:', 15, 152);
    doc.setFont('helvetica', 'normal');
    const splitNotes = doc.splitTextToSize(String(apt.notes || 'Vistoria e atendimento tecnico conforme padrao ABNT e protocolos MS Solucoes.'), 175);
    doc.text(splitNotes, 15, 159);

    // Aviso de Segurança para Portaria
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(15, 185, 180, 28, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('ORIENTACAO DE SEGURANCA PARA A PORTARIA:', 20, 193);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Os profissionais da MS Solucoes comparecem uniformizados e portando cracha de identificacao.', 20, 200);
    doc.text('Em caso de duvida na liberacao de acesso, valide pelo Plantao 24h: (61) 3344-0000 / (61) 99999-9999.', 20, 206);

    // Assinaturas
    doc.line(20, 252, 95, 252);
    doc.line(115, 252, 190, 252);
    doc.setFontSize(8.5);
    doc.text('Responsavel Tecnico • MS Solucoes', 32, 258);
    doc.text('Recebido por (Condominio / Cliente)', 125, 258);

    const slug = String(apt.clientName || 'cliente').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    doc.save(`ordem-visita-ms-solucoes-${slug}.pdf`);
    AudioService.playSuccessSound();
    if (typeof window.showToast === 'function') {
      window.showToast('Nota / Ordem de Visita (.PDF) baixada! 📄');
    }
  }

  return {
    exportScheduleBackupPdf,
    openClientVoucherModal,
    closeClientVoucherModal,
    downloadVoucherPng,
    copyVoucherImageAndOpenWhatsApp,
    shareVoucherViaWhatsApp,
    downloadClientOrderPdf
  };
})();

window.ReportsModule = ReportsModule;
