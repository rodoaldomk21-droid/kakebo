/**
 * KAKEBO CYCLE SYSTEM - CORE ARCHITECTURE
 * * Módulos:
 * 1. Storage: Camada de persistência (localStorage)
 * 2. CycleManager: Lógica de datas (02-19 vs 20-01)
 * 3. FinanceManager: Lógica do Kakebo e cálculos
 * 4. DebtManager: Lógica avançada de dívidas e pagamentos
 * 5. UI: Manipulação do DOM e Eventos
 */

// --- 1. STORAGE MODULE ---
class Storage {
    static get(key, defaultVal) {
        const val = localStorage.getItem(key);
        return val ? JSON.parse(val) : defaultVal;
    }
    static set(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }
}

// --- 2. CYCLE MODULE ---
class CycleManager {
    static getCurrentCycle() {
        const today = new Date();
        const day = today.getDate();
        const month = today.getMonth(); // 0-11
        const year = today.getFullYear();

        // Regra do Ciclo:
        // Dia 02 até 19 = Ciclo 1 (Do mês atual)
        // Dia 20 até 01 = Ciclo 2 (Cruza o mês)
        
        if (day >= 2 && day <= 19) {
            return {
                id: `C1_${month+1}_${year}`,
                label: `Ciclo 1 (${this.getMonthName(month)})`,
                type: 1
            };
        } else {
            // Se hoje é >= 20, pertence ao ciclo que termina no próximo mês
            // Se hoje é <= 1, pertence ao ciclo que começou no mês anterior
            const refMonth = (day >= 20) ? month : (month - 1);
            // Ajuste para virada de ano
            const finalRefMonth = refMonth < 0 ? 11 : refMonth;
            
            return {
                id: `C2_${finalRefMonth+1}_${year}`,
                label: `Ciclo 2 (Virada ${this.getMonthName(finalRefMonth)})`,
                type: 2
            };
        }
    }

    static getMonthName(idx) {
        const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        return months[idx];
    }
}

// --- 3. DEBT MODULE (REFACTORED) ---
class DebtManager {
    constructor() {
        // Migração de dados antigos se necessário
        this.debts = Storage.get('kakebo_debts', []);
        this.sanitizeDebts();
    }

    sanitizeDebts() {
        // Garante que dívidas antigas tenham a nova estrutura
        this.debts = this.debts.map(d => ({
            id: d.id || Date.now(),
            desc: d.desc,
            total: d.total || d.amt || d.orig || 0, // Suporta campos antigos
            paid: d.paid || (d.orig - d.amt) || 0,  // Tenta calcular o pago baseado no saldo antigo
            status: d.status || 'active',
            history: d.history || []
        }));
        this.save();
    }

    add(desc, total) {
        this.debts.push({
            id: Date.now(),
            desc,
            total: parseFloat(total),
            paid: 0,
            status: 'active',
            history: []
        });
        this.save();
    }

    pay(id, amount, cycleId) {
        const debt = this.debts.find(d => d.id == id);
        if (!debt) return false;

        const val = parseFloat(amount);
        debt.paid += val;
        
        // Histórico de pagamento
        debt.history.push({
            date: new Date().toLocaleDateString(),
            amount: val,
            cycleId: cycleId
        });

        if (debt.paid >= debt.total) {
            debt.status = 'paid';
            debt.paid = debt.total; // Trava no teto
        }

        this.save();
        return true;
    }

    getSummary() {
        const total = this.debts.reduce((acc, d) => acc + d.total, 0);
        const paid = this.debts.reduce((acc, d) => acc + d.paid, 0);
        return { total, paid, remaining: total - paid };
    }

    save() {
        Storage.set('kakebo_debts', this.debts);
    }
}

// --- 4. FINANCE MODULE ---
class FinanceManager {
    constructor() {
        this.transactions = Storage.get('kakebo_txs', []);
    }

    addTransaction(desc, amount, category) {
        const cycle = CycleManager.getCurrentCycle();
        this.transactions.push({
            id: Date.now(),
            desc,
            amount: parseFloat(amount),
            category,
            cycleId: cycle.id,
            date: new Date().toISOString()
        });
        this.save();
    }

    getCycleData(cycleId) {
        const txs = this.transactions.filter(t => t.cycleId === cycleId);
        const income = txs.filter(t => t.category === 'income').reduce((acc, t) => acc + t.amount, 0);
        const expenses = txs.filter(t => t.category !== 'income').reduce((acc, t) => acc + t.amount, 0);
        
        // Kakebo Breakdown
        const breakdown = { needs: 0, wants: 0, culture: 0, unexpected: 0 };
        txs.filter(t => t.category !== 'income').forEach(t => {
            if(breakdown[t.category] !== undefined) breakdown[t.category] += t.amount;
        });

        return { income, expenses, balance: income - expenses, breakdown, transactions: txs };
    }

    save() {
        Storage.set('kakebo_txs', this.transactions);
    }
}

// --- 5. UI CONTROLLER (THE GLUE) ---
class UI {
    constructor() {
        this.finance = new FinanceManager();
        this.debts = new DebtManager();
        this.currentCycle = CycleManager.getCurrentCycle();
        
        this.init();
    }

    init() {
        this.renderAll();
        this.bindEvents();
    }

    bindEvents() {
        // Navegação
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', () => this.switchView(btn));
        });

        // Form Transaction
        document.getElementById('formTransaction').addEventListener('submit', (e) => {
            e.preventDefault();
            const desc = document.getElementById('txDesc').value;
            const amt = document.getElementById('txAmount').value;
            const cat = document.getElementById('txCategory').value;
            
            this.finance.addTransaction(desc, amt, cat);
            this.showToast('Lançamento salvo!');
            e.target.reset();
            this.renderAll();
        });

        // Form Debt
        document.getElementById('formDebt').addEventListener('submit', (e) => {
            e.preventDefault();
            const desc = document.getElementById('debtDesc').value;
            const total = document.getElementById('debtTotal').value;
            
            this.debts.add(desc, total);
            this.showToast('Dívida adicionada ao plano');
            e.target.reset();
            this.renderAll();
        });

        // Modal Pagamento
        document.getElementById('formPayDebt').addEventListener('submit', (e) => {
            e.preventDefault();
            const id = document.getElementById('modalDebtId').value;
            const amount = parseFloat(document.getElementById('payAmount').value);
            
            if (this.debts.pay(id, amount, this.currentCycle.id)) {
                // Ao pagar dívida, sai dinheiro do caixa (Gasto Essencial/Dívida)
                this.finance.addTransaction(`Pgto Dívida: ${document.getElementById('modalDebtName').innerText}`, amount, 'needs');
                
                this.showToast('Pagamento registrado!');
                this.closeModal();
                this.renderAll();
            }
        });
    }

    renderAll() {
        // 1. Cycle Info
        document.getElementById('cycleLabel').innerText = this.currentCycle.label;

        // 2. Dashboard KPIs
        const data = this.finance.getCycleData(this.currentCycle.id);
        const debtData = this.debts.getSummary();

        document.getElementById('kpiBalance').innerText = this.fmt(data.balance);
        document.getElementById('kpiSpent').innerText = this.fmt(data.expenses);
        document.getElementById('kpiDebt').innerText = this.fmt(debtData.remaining);

        // 3. Alerts
        const alertBox = document.getElementById('cycleAlert');
        if (data.income > 0 && (data.expenses / data.income) > 0.8) {
            alertBox.innerHTML = `<p style="color:var(--danger); font-weight:600;">⚠️ Atenção: Você já consumiu ${(data.expenses/data.income*100).toFixed(0)}% da renda deste ciclo.</p>`;
        } else {
            alertBox.innerHTML = `<p style="color:var(--success);">✅ Orçamento controlado.</p>`;
        }

        // 4. Lists
        this.renderTransactions(data.transactions);
        this.renderDebts();
        this.renderChart(data.breakdown, data.expenses);
    }

    renderTransactions(list) {
        const container = document.getElementById('transactionsList');
        container.innerHTML = '';
        list.slice().reverse().forEach(t => {
            const isInc = t.category === 'income';
            container.innerHTML += `
                <div class="list-item">
                    <div>
                        <strong>${t.desc}</strong><br>
                        <small style="color:var(--text-muted)">${this.catName(t.category)}</small>
                    </div>
                    <div style="font-weight:700; color:${isInc ? 'var(--success)' : 'var(--text-main)'}">
                        ${isInc ? '+' : '-'} ${this.fmt(t.amount)}
                    </div>
                </div>
            `;
        });
    }

    renderDebts() {
        const container = document.getElementById('debtsList');
        container.innerHTML = '';
        this.debts.debts.forEach(d => {
            const percent = Math.min(100, (d.paid / d.total) * 100);
            const isPaid = d.status === 'paid';
            
            container.innerHTML += `
                <div class="debt-card" style="opacity: ${isPaid ? 0.6 : 1}">
                    <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
                        <strong>${d.desc} ${isPaid ? '✅' : ''}</strong>
                        <span>${this.fmt(d.total - d.paid)} restantes</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width:${percent}%"></div>
                    </div>
                    ${!isPaid ? `
                        <div class="debt-actions">
                            <button class="btn-sm btn-pay" onclick="App.UI.openPayModal(${d.id}, '${d.desc}')">Abater Valor</button>
                        </div>
                    ` : '<small style="color:var(--success)">Dívida Quitada! Parabéns!</small>'}
                </div>
            `;
        });
    }

    renderChart(breakdown, total) {
        const container = document.getElementById('kakeboChart');
        if(total === 0) { container.innerHTML = '<p style="text-align:center; color:#ccc; padding:20px;">Sem dados</p>'; return; }
        
        let html = '';
        for (const [key, val] of Object.entries(breakdown)) {
            if(val > 0) {
                const pct = (val / total) * 100;
                html += `
                    <div style="margin-bottom:10px;">
                        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                            <span>${this.catName(key)}</span>
                            <span>${pct.toFixed(0)}%</span>
                        </div>
                        <div style="height:6px; background:#F1F5F9; border-radius:3px;">
                            <div style="height:100%; width:${pct}%; background:var(--primary); border-radius:3px;"></div>
                        </div>
                    </div>
                `;
            }
        }
        container.innerHTML = html;
    }

    // Helpers
    switchView(btn) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        
        const target = btn.dataset.target;
        document.getElementById(target).classList.add('active');
        btn.classList.add('active');
    }

    openPayModal(id, desc) {
        document.getElementById('modalPay').style.display = 'flex';
        document.getElementById('modalDebtId').value = id;
        document.getElementById('modalDebtName').innerText = desc;
    }

    closeModal() {
        document.getElementById('modalPay').style.display = 'none';
        document.getElementById('formPayDebt').reset();
    }

    showToast(msg) {
        const t = document.getElementById('toast');
        t.innerText = msg;
        t.classList.add('show');
        setTimeout(() => t.classList.remove('show'), 3000);
    }

    fmt(v) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v); }
    
    catName(c) {
        const map = { needs: 'Essencial', wants: 'Desejos', culture: 'Cultura', unexpected: 'Imprevistos', income: 'Receita' };
        return map[c] || c;
    }
}

// Inicializa a aplicação e expõe para o HTML (para o onclick funcionar)
const App = { UI: new UI() };