#!/usr/bin/env python3
"""Render reproducible PNG evidence from sanitized reliability aggregates.

Dependency: matplotlib (tested with 3.6.3). No network, raw logs or kubeconfig.
Run: python3 tools/evidence/render_reliability.py
"""
import argparse
import json
import os
from pathlib import Path
import tempfile

os.environ.setdefault('MPLCONFIGDIR', str(Path(tempfile.gettempdir()) / 'ticketing-evidence-mpl'))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

ROOT = Path(__file__).resolve().parents[2]
NAVY = '#183B66'
TEAL = '#008F8C'
INK = '#122740'
MUTED = '#52657B'
GRID = '#DCE5EF'
PALE = '#F2F6FA'
GREEN = '#177654'
WHITE = '#FFFFFF'


def load(path):
    result = json.loads(path.read_text())
    assert result['passed'] and result['cleanup_verified'], 'Render only the stated successful rehearsal evidence'
    return result


def base_figure(title, subtitle, height=8.5):
    plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 12,
                         'axes.labelcolor': MUTED, 'xtick.color': MUTED,
                         'ytick.color': INK, 'text.color': INK})
    fig = plt.figure(figsize=(14, height), facecolor=WHITE)
    fig.text(.06, .955, 'TICKETING  /  MEASURED EVIDENCE', color=TEAL, fontsize=10, weight='bold', va='top')
    fig.text(.06, .908, title, fontsize=26, weight='bold', va='top')
    fig.text(.06, .85, subtitle, color=MUTED, fontsize=12, va='top')
    return fig


def clean_axis(ax, *, horizontal=False):
    for spine in ax.spines.values():
        spine.set_visible(False)
    ax.set_axisbelow(True)
    ax.grid(axis='x' if horizontal else 'y', color=GRID, linewidth=.8)
    ax.tick_params(length=0, pad=9)


def source_footer(fig, local, hosted, detail):
    fig.text(.06, .073, detail, fontsize=10, color=MUTED, va='top')
    fig.text(.06, .042,
             f"Sources: local {local['source_commit'][:7]} · hosted {hosted['source_commit'][:7]}  |  "
             f"Executed {local['executed_date']} / {hosted['executed_date']}  |  sanitized JSON aggregates",
             fontsize=9, color=MUTED, va='top')


def badge(fig, x, width, label, value):
    patch = FancyBboxPatch((x, .145), width, .12, transform=fig.transFigure,
                           boxstyle='round,pad=0.007,rounding_size=0.012',
                           facecolor=PALE, edgecolor='none')
    fig.patches.append(patch)
    fig.text(x + .016, .235, label, color=MUTED, fontsize=10, va='top')
    fig.text(x + .016, .202, value, color=INK, fontsize=18, weight='bold', va='top')


def latency(fig_path, local, hosted):
    fig = base_figure('HTTP latency across two independent runs',
                      'Synthetic auth + ephemeral MongoDB · 1 iteration/s for 30 s · direct pod tunnel')
    ax = fig.add_axes([.09, .36, .85, .40])
    metrics = ('med', 'p(95)', 'p(99)')
    names = ['p50 / median', 'p95', 'p99']
    left = [local['load']['http_req_duration']['values'][key] for key in metrics]
    right = [hosted['load']['http_req_duration']['values'][key] for key in metrics]
    x = list(range(3))
    for offset, values, label, color in [(-.18, left, 'Local rehearsal', NAVY),
                                          (.18, right, 'Hosted GitHub Actions', TEAL)]:
        bars = ax.bar([i + offset for i in x], values, width=.30, color=color,
                      label=label, zorder=3)
        for bar, value in zip(bars, values):
            ax.text(bar.get_x() + bar.get_width()/2, value + 1.7, f'{value:.2f}',
                    ha='center', va='bottom', fontsize=12, weight='bold', color=color)
    ax.set_ylim(0, max(left + right) * 1.27)
    ax.set_ylabel('HTTP request duration (ms)', labelpad=15)
    ax.set_xticks(x, names)
    clean_axis(ax)
    ax.legend(loc='upper left', bbox_to_anchor=(0, 1.16), ncol=2, frameon=False,
              fontsize=11, handlelength=1.3, columnspacing=2)
    badge(fig, .06, .207, 'REQUESTS PER RUN', f"{int(local['load']['http_reqs']['values']['count'])} / {int(hosted['load']['http_reqs']['values']['count'])}")
    badge(fig, .285, .207, 'FUNCTIONAL CHECKS', '62 / 62 in each')
    badge(fig, .51, .207, 'OBSERVED HTTP ERRORS', '0 in each')
    badge(fig, .735, .207, 'DROPPED ITERATIONS', '0 in each')
    source_footer(fig, local, hosted,
        'Independent environments, not a before/after benchmark. Small functional load; no capacity or production SLO claim.')
    fig.savefig(fig_path, dpi=170, facecolor=WHITE, metadata={'Software': 'Ticketing measured evidence renderer'})
    plt.close(fig)


def paired_horizontal(ax, categories, local_values, hosted_values, upper):
    y = list(range(len(categories)))
    for offset, values, color in [(.17, local_values, NAVY), (-.17, hosted_values, TEAL)]:
        bars = ax.barh([v + offset for v in y], values, height=.27, color=color, zorder=3)
        for bar, value in zip(bars, values):
            ax.text(value + upper*.018, bar.get_y() + bar.get_height()/2,
                    f'{value:.3f} s', va='center', fontsize=11, weight='bold', color=color)
    ax.set_yticks(y, categories)
    ax.set_xlim(0, upper)
    ax.set_xlabel('Elapsed time (seconds)', labelpad=9)
    clean_axis(ax, horizontal=True)


def fault_recovery(fig_path, local, hosted):
    fig = base_figure('Fault injection and verified recovery',
                     'Two distinct scenarios · auth + ephemeral MongoDB · synthetic data · single-node Kind', height=9.8)
    # Distinct scales prevent the undo check from being mistaken for database recovery.
    fig.text(.06, .785, '01  IMAGE ROLLOUT / UNDO CHECK', fontsize=13, weight='bold', color=NAVY)
    fig.text(.56, .785, '02  DATABASE DEPENDENCY LOSS', fontsize=13, weight='bold', color=TEAL)
    left = fig.add_axes([.17, .565, .28, .16])
    paired_horizontal(left, ['Undo → verified\nauth smoke'],
                      [local['rollback_to_verified_recovery_seconds']],
                      [hosted['rollback_to_verified_recovery_seconds']], .28)
    right = fig.add_axes([.67, .565, .26, .16])
    paired_horizontal(right, ['Restore → auth\nverified', 'Loss → readiness\n503; liveness 200'],
                      [local['database_restore_to_verified_recovery_seconds'], local['database_loss_detection_seconds']],
                      [hosted['database_restore_to_verified_recovery_seconds'], hosted['database_loss_detection_seconds']], 10.5)
    fig.text(.06, .505, 'Healthy replica retained; tunnel stayed pinned.\nUndo timing is not outage duration.',
             fontsize=11, color=MUTED, va='top', linespacing=1.5)
    fig.text(.56, .505, 'Graceful MongoDB pod stop and restore.\nA stalled network partition can behave differently.',
             fontsize=11, color=MUTED, va='top', linespacing=1.5)
    # A common key applies to both panels, whose x axes are intentionally separate.
    fig.text(.06, .432, '■  Local rehearsal', color=NAVY, fontsize=11, weight='bold')
    fig.text(.24, .432, '■  Hosted GitHub Actions', color=TEAL, fontsize=11, weight='bold')
    labels = [
        ('Intended missing-image failure observed', 'missing_local_image_observed'),
        ('Same auth pod; zero restarts during DB scenario', 'auth_pod_identity_preserved'),
        ('Baseline, rollback and DB recovery auth smoke', 'smoke'),
        ('Owned cluster / network / image cleanup verified', 'cleanup_verified'),
    ]
    table_ax = fig.add_axes([.06, .15, .88, .235])
    table_ax.axis('off')
    values = []
    for label, key in labels:
        row = [label]
        for source in (local, hosted):
            if key == 'smoke':
                passed = all(source['smoke_checks'][name]['passed'] for name in
                             ['baseline_smoke', 'recovery_smoke', 'database_recovery_smoke'])
            elif key == 'auth_pod_identity_preserved':
                passed = source[key] and source['auth_restarts_during_database_scenario'] == 0
            else:
                passed = source[key]
            row.append('PASS' if passed else 'FAIL')
        values.append(row)
    table = table_ax.table(cellText=values, colLabels=['VERIFIED ASSERTION', 'LOCAL', 'HOSTED'],
                           cellLoc='left', colLoc='left', colWidths=[.72, .14, .14], bbox=[0,0,1,1])
    table.auto_set_font_size(False)
    table.set_fontsize(11)
    for (row, col), cell in table.get_celld().items():
        cell.set_linewidth(0)
        cell.PAD = .018
        cell.set_facecolor(PALE if row % 2 == 0 else WHITE)
        if row == 0:
            cell.set_facecolor(NAVY)
            cell.set_text_props(color=WHITE, weight='bold', fontsize=10)
        elif col:
            cell.set_text_props(color=GREEN if cell.get_text().get_text() == 'PASS' else '#AB3030', weight='bold')
    source_footer(fig, local, hosted,
        'Direct pod port-forward; Service/Ingress balancing and full ticketing-system availability were not tested.')
    fig.savefig(fig_path, dpi=170, facecolor=WHITE, metadata={'Software': 'Ticketing measured evidence renderer'})
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--local', type=Path, default=ROOT/'tools/reliability/evidence/2026-12-05-summary.json')
    parser.add_argument('--hosted', type=Path, default=ROOT/'docs/evidence/reliability-hosted-summary.json')
    parser.add_argument('--output-dir', type=Path, default=ROOT/'docs/evidence/images')
    args = parser.parse_args()
    local, hosted = load(args.local), load(args.hosted)
    # Fixed text in the cards is validated against the source rather than fabricated.
    for source in (local, hosted):
        assert source['load']['checks']['values']['passes'] == 62
        assert source['load']['checks']['values']['fails'] == 0
        assert source['load']['http_req_failed']['values']['rate'] == 0
        assert source['load']['dropped_iterations']['values']['count'] == 0
    args.output_dir.mkdir(parents=True, exist_ok=True)
    latency(args.output_dir/'reliability-http-latency.png', local, hosted)
    fault_recovery(args.output_dir/'reliability-fault-recovery.png', local, hosted)
    print('Rendered two reliability charts from sanitized aggregates; no raw runtime metadata read.')


if __name__ == '__main__':
    main()
