import Orbe from './Orbe.jsx'

// O arremesso da esfera quando se troca de seção.
//
// A esfera sai da marca do cabeçalho, voa num arco até o botão clicado,
// sacode como quem prendeu alguma coisa lá dentro e some num estouro.
//
// O arco sai de duas animações empilhadas: a de fora leva na horizontal, a de
// dentro sobe e desce. Juntas desenham a parábola, sem precisar calcular curva
// nenhuma em JavaScript. O giro e a sacudida ficam numa terceira camada.
export default function ArremessoDaEsfera({ lance, onFim }) {
  if (!lance) return null

  return (
    <span
      className="arremesso"
      key={lance.id}
      style={{ '--de': `${lance.de}px`, '--para': `${lance.para}px`, '--alto': `${lance.alto}px` }}
      aria-hidden="true"
      onAnimationEnd={onFim}
    >
      <span className="arremesso-arco">
        <span className="arremesso-orbe">
          <Orbe size={26} />
        </span>
        <span className="arremesso-estouro" />
      </span>
    </span>
  )
}
