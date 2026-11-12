"""ZeroLens Earshot (Z Animator Sound Engine): 252-sound physical & procedural SFX bank, kit mixer, and audio ears for Z Animator & Z Editor.

Python API (models load lazily on first use and stay warm):

    import earshot
    from earshot.forge import bank, sfx, kit
    y, meta = bank.render('whoosh_fast/crisp', dur=0.8, apex=0.32)
    y, meta = bank.render('pluck/kalimba', pitch='E5')
    y, meta = bank.render('ui_pop/soft', pitch='A4')
"""
import importlib

__version__ = '1.0.0-zerolens'
__author__ = 'ZeroLens AI Studio'

# modules that are callable as their main function (see _callable.py)
_CALLABLE = {'describe', 'match', 'compare', 'realness', 'timeline', 'sheet', 'critique', 'profile'}
# functions whose name is not a module name
_FUNCS = {'rank': ('search', 'rank'), 'find': ('search', 'find'), 'ab': ('compare', 'ab'),
          'measure': ('features', 'measure'), 'llm_critique': ('llm', 'critique')}


def __getattr__(name):
    if name in _CALLABLE:
        return importlib.import_module(f'earshot.{name}')
    if name in _FUNCS:
        mod, fn = _FUNCS[name]
        return getattr(importlib.import_module(f'earshot.{mod}'), fn)
    raise AttributeError(name)  # anything else: normal submodule import
