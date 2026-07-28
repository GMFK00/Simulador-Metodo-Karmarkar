# Simulador do Método de Karmarkar

Aplicação web desenvolvida como trabalho acadêmico para demonstrar a resolução
de um problema de programação linear por um método de ponto interior.

O solver utiliza uma implementação didática do método primal de escala afim,
apresentado no contexto do método de Karmarkar. A interface mostra a região
viável e o caminho percorrido pelas aproximações até a solução.

## Escopo

O simulador trabalha com problemas no formato:

```text
Maximizar cᵀx

sujeito a:
Ax ≤ b
x ≥ 0
```

A demonstração aceita:

- duas variáveis;
- duas restrições;
- valores não negativos no lado direito das restrições;
- um ponto inicial estritamente viável próximo da origem.

O projeto tem finalidade didática e não substitui bibliotecas de otimização
numérica destinadas a uso científico ou industrial.

## Execução

Como a aplicação utiliza módulos JavaScript, sirva os arquivos por HTTP:

```powershell
python -m http.server 8000
```

Depois acesse `http://localhost:8000`.

Não há etapa de build nem dependências de produção instaladas por npm.

## Testes

Os testes usam o executor nativo do Node.js:

```powershell
npm test
```

Os casos cobrem:

- solução ótima com restrições acopladas;
- limites independentes;
- limites pequenos, que exigem adaptação do ponto inicial;
- restrições redundantes;
- problema ilimitado;
- validação das dimensões aceitas.

## Limitações conhecidas

- a visualização é bidimensional;
- o método requer um ponto interior estritamente viável;
- não há uma etapa de Fase I para procurar pontos interiores em casos gerais;
- a implementação considera somente maximização e restrições do tipo `≤`;
- resultados estão sujeitos às tolerâncias e ao arredondamento numérico.

## Licença

Distribuído sob a licença MIT. Consulte [LICENSE](LICENSE).
