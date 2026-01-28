# Kakebo Cycle System 🎯

Sistema de controle financeiro pessoal baseado na filosofia Kakebo, otimizado para ciclos quinzenais/mensais (02-19 e 20-01).

## 🏗 Arquitetura

O projeto segue uma arquitetura modular baseada em Classes ES6, rodando inteiramente no cliente (Browser/PWA) sem dependências de build (Webpack/Vite), facilitando a hospedagem estática.

### Estrutura de Módulos (`js/app.js`):
1.  **Storage:** Camada de abstração do `localStorage`. Garante persistência dos dados.
2.  **CycleManager:** Calcula o ciclo financeiro ativo baseado na data atual.
3.  **FinanceManager:** Gerencia transações, categorias e cálculos de saldo (Income - Expenses).
4.  **DebtManager:** Controla dívidas de longo prazo, permitindo amortizações parciais e histórico.
5.  **UI:** Controlador central que conecta a lógica de negócios com o DOM.

## 🚀 Como Rodar

1. Baixe os arquivos.
2. Abra `index.html` em qualquer navegador.
3. Para instalar como App (PWA):
   - **Android:** Chrome > Menu > Instalar Aplicativo.
   - **iOS:** Safari > Compartilhar > Adicionar à Tela de Início.

## 📊 Regras de Negócio

- **Ciclos:**
    - **Ciclo 1:** Dias 02 a 19 do mês corrente.
    - **Ciclo 2:** Dia 20 até dia 01 do mês seguinte.
- **Dívidas:**
    - O pagamento de uma dívida gera automaticamente um lançamento de despesa ("needs") no ciclo atual, reduzindo o saldo disponível.

## 🛠 Roadmap
- [ ] Exportação de dados para CSV.
- [ ] Modo Escuro (Dark Mode).
- [ ] Sincronização em nuvem (Firebase).

---
Desenvolvido com padrão Clean Code.