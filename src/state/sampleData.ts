/**
 * Built-in deterministic sample CSV dataset (ISO YYYY-MM-DD dates).
 * Demonstrates:
 * - Nested phases (P1, P2, P3, P4)
 * - A 100% completed parent (P1) with 4 children (showcases Auto Mode hiding)
 * - Dependencies across tasks and phases
 * - Milestones (duration_days = 0)
 * - Missing end_date computed via Mon-Fri working days (T2.3)
 * - Intentional edge cases for Diagnostics validation:
 *   1) Non-ISO date row (T4.9 with 18/05/2026)
 *   2) Orphan parent_id (T4.3 pointing to non-existent P99)
 *   3) Circular dependency loop (T3.3 <-> T3.4)
 *   4) Fractional decimal progress (T2.2 with 0.65)
 */
export const SAMPLE_CSV_FILENAME = 'cronograma_erp_2026_sample.csv';
export const SAMPLE_SIMULATED_TODAY = '2026-04-14';

export const SAMPLE_CSV_CONTENT = `id,parent_id,name,start_date,end_date,duration_days,progress_pct,dependencies,phase
P1,,Fase 1: Descoberta e Arquitetura,2026-03-02,2026-03-27,20,100,,Descoberta
T1.1,P1,Levantamento de Requisitos e Stakeholders,2026-03-02,2026-03-09,6,100,,Descoberta
T1.2,P1,Mapeamento de Processos e Integrações,2026-03-10,2026-03-17,6,100,T1.1,Descoberta
T1.3,P1,Especificação Técnica e Modelo de Dados,2026-03-18,2026-03-25,6,100,T1.2,Descoberta
M1,P1,Aprovação da Arquitetura (Go/No-Go),2026-03-27,2026-03-27,0,100,T1.3,Descoberta
P2,,Fase 2: Engenharia e Desenvolvimento,2026-03-30,2026-05-08,30,58,M1,Engenharia
T2.1,P2,Configuração de Infraestrutura Local,2026-03-30,2026-04-07,7,100,M1,Engenharia
T2.2,P2,Módulo Financeiro e Contábil,2026-04-06,2026-04-21,12,0.65,T2.1,Engenharia
T2.3,P2,Motor de Relatórios Offline (end_date calc.),2026-04-08,,10,45,T2.1,Engenharia
T2.4,P2,Migração de Base Legada (Atrasada),2026-04-01,2026-04-10,8,70,T2.1,Engenharia
T2.5,P2,API de Conciliação e Auditoria,2026-04-22,2026-05-06,11,15,T2.2|T2.3,Engenharia
M2,P2,Congelamento de Código (Code Freeze),2026-05-08,2026-05-08,0,0,T2.5,Engenharia
P3,,Fase 3: Homologação e Qualidade,2026-05-11,2026-06-05,20,10,M2,Qualidade
T3.1,P3,Plano de Testes Integrados (UAT),2026-05-11,2026-05-19,7,25,M2,Qualidade
T3.2,P3,Testes de Carga e Segurança Offline,2026-05-18,2026-05-26,7,0,T3.1,Qualidade
T3.3,P3,Correções Críticas de Homologação,2026-05-27,2026-06-02,5,0,T3.2|T3.4,Qualidade
T3.4,P3,Validação de Regressão (Ciclo Teste),2026-05-29,2026-06-04,5,0,T3.3,Qualidade
M3,P3,Aceite Formal do Comitê,2026-06-05,2026-06-05,0,0,T3.4,Qualidade
P4,,Fase 4: Treinamento e Go-Live,2026-06-08,2026-06-26,15,0,M3,Go-Live
T4.1,P4,Capacitação de Usuários-Chave,2026-06-08,2026-06-16,7,0,M3,Go-Live
T4.2,P4,Plano de Virada e Rollback,2026-06-17,2026-06-23,5,0,T4.1,Go-Live
M4,P4,Entrada em Produção (Go-Live),2026-06-26,2026-06-26,0,0,T4.2,Go-Live
T4.3,P99,Auditoria Independente (Pai Órfão),2026-05-04,2026-05-12,7,30,T2.4,Governança
T4.9,P4,Data Não-ISO (Ignorada c/ Alerta),18/05/2026,25/05/2026,6,0,,Governança`;
