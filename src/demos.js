import { tr } from './locale'
const ui = (...items) => '\n\n```dsh-ui\n' + JSON.stringify({ items }) + '\n```\n\n'
const transform = (x, y) =>
  "<svg viewBox='0 0 240 152'><path stroke='#8593aa' stroke-dasharray='3 4' fill='none' d='M10 76 H230 M120 6 V146'/><path d='M120 76 L" +
  x +
  ' 76 L' +
  x +
  ' ' +
  y +
  ' L120 ' +
  y +
  " Z' fill='#5289ed' fill-opacity='.2' stroke='#518ffa' stroke-width='2'/><path stroke='#26bb98' stroke-width='3' d='M120 76 L" +
  x +
  ' ' +
  y +
  "'/><circle cx='" +
  x +
  "' cy='" +
  y +
  "' r='5' fill='#26bb98'/></svg>"
export const getDemos = () => [
  [
    tr('函数实验室'),
    tr('振幅怎样改变正弦波？'),
    tr('调节 **a**，观察蓝色曲线的波峰和波谷。橙线是固定的参考曲线。') +
      ui({
        type: 'plot',
        title: tr('振幅与波形'),
        xMin: -6.28,
        xMax: 6.28,
        yMin: -3,
        yMax: 3,
        series: [
          {
            expr: 'a*sin(x)',
            label: 'a · sin(x)',
            color: '#6498ff',
            params: [{ name: 'a', value: 2, min: -3, max: 3, step: 0.1 }],
          },
          { expr: 'cos(x)', label: 'cos(x)', color: '#ffa666' },
        ],
      }) +
      tr('当 $a=0$ 时，正弦波变成一条水平线。') +
      ui({
        type: 'button',
        label: tr('为什么周期没有改变？'),
        action: tr('请用单位圆解释为什么改变振幅不会影响正弦函数的周期。'),
        full: true,
      }),
  ],
  [
    tr('随堂小测'),
    tr('出一道关于导数的选择题。'),
    tr('试试这道题，点选后可以直接查看解析。') +
      ui({
        type: 'quiz',
        question: tr('函数 f(x) = x² 在 x = 3 处的斜率是多少？'),
        options: [
          { label: '3', feedback: tr('还需要乘以指数 2。') },
          { label: '6', correct: true },
          { label: '9', feedback: tr('这是函数值。') },
        ],
        explanation: tr('求导得 f′(x) = 2x，代入 3 得 6。'),
      }) +
      ui({
        type: 'button',
        full: true,
        label: tr('再来一道进阶题'),
        action: tr('请出一道复合函数求导的进阶交互选择题，选完再显示解析。'),
      }),
  ],
  [
    tr('数值计算'),
    tr('做一个可以修改尺寸的面积计算器。'),
    tr('输入宽度，拖动高度滑杆，本地计算结果会随之更新。') +
      '\n\n```dsh-ui\n' +
      JSON.stringify({
        computed: [{ id: 'area', expr: 'w*h' }],
        items: [
          {
            type: 'card',
            title: tr('矩形面积'),
            items: [
              { type: 'input', inputType: 'number', id: 'w', label: tr('宽 · 米'), value: '3' },
              { type: 'slider', id: 'h', label: tr('高 · 米'), min: 1, max: 10, step: 1, value: 4 },
              { type: 'stat', label: tr('面积 · 平方米'), value: '{{area}}' },
            ],
          },
        ],
      }) +
      '\n```',
  ],
  [
    tr('空间模型'),
    tr('用简单的立体模型说明三视图。'),
    tr('拖动这个 **L 形组合体**，分别从正面、上面和左侧观察。') +
      ui({
        type: 'scene3d',
        title: tr('组合体 · 拖动旋转'),
        meshes: [
          { shape: 'box', size: [2.4, 0.72, 1.2], position: [0, -0.4, 0], color: '#508bd9' },
          { shape: 'box', size: [0.8, 0.94, 1.2], position: [-0.8, 0.43, 0], color: '#89caff' },
        ],
      }) +
      ui({
        type: 'tabs',
        tabs: [tr('主视图'), tr('俯视图'), tr('左视图')].map((label, i) => ({
          label,
          items: [
            {
              type: 'text',
              content: [
                tr('从正面看，轮廓像字母 L。'),
                tr('从上面看，外轮廓是长方形，左侧多出一条棱线。'),
                tr('从左侧看，外轮廓是长方形。'),
              ][i],
            },
          ],
        })),
      }),
  ],
  [
    tr('数据与清单'),
    tr('做一张本周学习报告示例。'),
    tr('下面是示例数据，点击表头可以排序。') +
      ui(
        {
          type: 'card',
          title: tr('学习时间 · 本周'),
          items: [
            {
              type: 'stat',
              label: tr('累计时长'),
              value: tr('12 小时'),
              delta: '+20%',
              spark: [1, 3, 2, 2, 1, 3, 4],
            },
            { type: 'progress', label: tr('每周目标'), value: 75, valueLabel: '12 / 16 h' },
          ],
        },
        {
          type: 'table',
          columns: [tr('科目'), tr('小时')],
          types: ['text', 'bar'],
          rows: [
            [tr('数学'), '6'],
            [tr('物理'), '4'],
            [tr('英语'), '2'],
          ],
        },
      ) +
      tr('**下次复习**') +
      ui(
        { type: 'checkbox', label: tr('整理错题') },
        { type: 'checkbox', label: tr('重做物理实验题') },
        { type: 'checkbox', label: tr('复习词汇') },
      ),
  ],
  [
    tr('齿轮实验'),
    tr('怎样让输出转速减半？'),
    tr('让从动轮的齿数是主动轮的两倍。点击播放，试试改变齿数。') +
      ui({ type: 'gears', driver: 24, driven: 48, rpm: 12 }),
  ],
  [
    tr('配对游戏'),
    tr('用一个小游戏帮我复习英文单词。'),
    tr('找出四组对应的词。') +
      ui({
        type: 'match',
        pairs: [
          ['tide', tr('潮汐')],
          ['dawn', tr('黎明')],
          ['mist', tr('薄雾')],
          ['breeze', tr('微风')],
        ],
      }),
  ],
  [
    tr('线性变换'),
    tr('复习线性代数，矩阵怎么改变向量？'),
    tr('从向量 $(1,1)$ 开始。拖动滑杆改变横向伸缩系数 $a$，观察绿色端点。') +
      ui({
        type: 'liveSvg',
        label: tr('横向伸缩 a'),
        value: 1,
        min: -2,
        max: 2,
        step: 0.1,
        code: transform('{{120+50*value}}', 26),
      }) +
      tr('横坐标乘以 $a$，纵坐标不变。负号表示关于纵轴翻转。') +
      ui({
        type: 'quiz',
        question: tr('当 a = −1 时，向量指向哪里？'),
        options: [
          { label: 'A', svg: transform(170, 26) },
          { label: 'B', svg: transform(70, 26), correct: true },
          { label: 'C', svg: transform(70, 126) },
        ],
        explanation: tr('(1, 1) 变成 (−1, 1)，指向左上方。'),
      }) +
      ui({
        type: 'table',
        columns: [tr('变换'), tr('结果'), tr('示意图')],
        rows: [
          [tr('恒等'), '$(1,1)$', { type: 'svg', code: transform(170, 26) }],
          [tr('横向加倍'), '$(2,1)$', { type: 'svg', code: transform(220, 26) }],
        ],
      }),
  ],
  [
    tr('动手选方向'),
    tr('我想从零学习工程制图。'),
    tr('你最想先解决哪个问题？选中后，用下面的按钮继续。') +
      ui({
        type: 'choices',
        title: tr('选择学习方向'),
        mode: 'multi',
        items: [
          { label: tr('三视图'), hint: tr('空间关系不容易想象') },
          { label: tr('剖面图'), hint: tr('不确定剖切后会看到什么') },
          { label: tr('尺寸标注'), hint: tr('读不懂公差和标记') },
        ],
        submit: tr('开始学习'),
        action: tr('请结合我选的内容，设计一个循序渐进的交互练习。'),
      }),
  ],
]
