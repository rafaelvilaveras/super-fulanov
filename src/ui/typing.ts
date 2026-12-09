/** Há um campo de texto aberto (console de cheats): atalhos globais de uma letra (N som, M mapa) ficam desligados */
let typing = false;

export const isTyping = () => typing;
export const setTyping = (on: boolean) => {
  typing = on;
};
