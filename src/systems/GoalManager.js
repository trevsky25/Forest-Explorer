const GOAL_TARGET = 8;

export class GoalManager {
  constructor(toast, hud) {
    this.toast = toast;
    this.hud = hud;
    this.matureTrees = 0;
    this.target = GOAL_TARGET;
    this.completed = false;
    this._onCompleteCallbacks = [];
    this._milestones = new Set();
    this._tutorialShown = false;
    this.refresh();
  }

  showTutorial() {
    if (this._tutorialShown) return;
    this._tutorialShown = true;
    this.toast.show('You are the new Forest Keeper.', { duration: 4500, kind: 'narrative' });
    setTimeout(() => {
      this.toast.show(`Restore the forest — plant ${this.target} trees and let them grow.`, { duration: 5500, kind: 'narrative' });
    }, 1200);
    setTimeout(() => {
      this.toast.show('Right-click to plant. Left-click to chop. Wander, be calm.', { duration: 5500, kind: 'hint' });
    }, 2400);
  }

  reportSaplingPlanted() {
    this.toast.show('Sapling planted', { duration: 1800, kind: 'event' });
  }

  reportLogCollected(total) {
    if (total === 1) this.toast.show('First log collected', { duration: 1800, kind: 'event' });
  }

  reportTreeMatured() {
    this.matureTrees++;
    this.refresh();

    const t = this.matureTrees;
    const target = this.target;

    if (t === target && !this.completed) {
      this.completed = true;
      this.toast.show('The forest is whole again.', { duration: 6000, kind: 'win' });
      for (const cb of this._onCompleteCallbacks) cb();
      return;
    }

    const milestones = [1, Math.floor(target / 2), target - 1];
    if (milestones.includes(t) && !this._milestones.has(t)) {
      this._milestones.add(t);
      if (t === 1) this.toast.show('A new tree takes root.', { duration: 2500, kind: 'event' });
      else if (t === target - 1) this.toast.show('One more to restore the forest.', { duration: 3000, kind: 'event' });
      else this.toast.show(`${t} of ${target} restored.`, { duration: 2500, kind: 'event' });
    }
  }

  onComplete(cb) {
    this._onCompleteCallbacks.push(cb);
  }

  refresh() {
    if (this.hud) this.hud.setGoal(this.matureTrees, this.target);
  }

  serialize() {
    return {
      matureTrees: this.matureTrees,
      target: this.target,
      completed: this.completed,
      tutorialShown: this._tutorialShown,
      milestones: Array.from(this._milestones)
    };
  }

  restore(data) {
    if (!data) return;
    this.matureTrees = data.matureTrees ?? 0;
    this.target = data.target ?? GOAL_TARGET;
    this.completed = data.completed ?? false;
    this._tutorialShown = data.tutorialShown ?? false;
    this._milestones = new Set(data.milestones ?? []);
    this.refresh();
  }
}
