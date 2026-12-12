const ui = (...items) => '\n\n```dsh-ui\n' + JSON.stringify({ items }) + '\n```\n\n'
export const demos = [
  [
    '函数实验室',
    '振幅怎样改变正弦波？',
    '调节 **a**，观察蓝色曲线的波峰和波谷。橙线是固定的参考曲线。' +
      ui({
        type: 'plot',
        title: '振幅与波形',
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
      '当 $a=0$ 时，正弦波变成一条水平线。' +
      ui({
        type: 'button',
        label: '为什么周期没有改变？',
        action: '请用单位圆解释为什么改变振幅不会影响正弦函数的周期。',
        full: true,
      }),
  ],
  [
    '随堂小测',
    '出一道关于导数的选择题。',
    '试试这道题，点选后可以直接查看解析。' +
      ui({
        type: 'quiz',
        question: '函数 f(x) = x² 在 x = 3 处的斜率是多少？',
        options: [
          { label: '3', feedback: '还需要乘以指数 2。' },
          { label: '6', correct: true },
          { label: '9', feedback: '这是函数值。' },
        ],
        explanation: '求导得 f′(x) = 2x，代入 3 得 6。',
      }) +
      ui({
        type: 'button',
        full: true,
        label: '再来一道进阶题',
        action: '请出一道复合函数求导的进阶交互选择题，选完再显示解析。',
      }),
  ],
  [
    '数值计算',
    '做一个可以修改尺寸的面积计算器。',
    '输入宽度，拖动高度滑杆，本地计算结果会随之更新。\n\n```dsh-ui\n' +
      JSON.stringify({
        computed: [{ id: 'area', expr: 'w*h' }],
        items: [
          {
            type: 'card',
            title: '矩形面积',
            items: [
              { type: 'input', inputType: 'number', id: 'w', label: '宽 · 米', value: '3' },
              { type: 'slider', id: 'h', label: '高 · 米', min: 1, max: 10, step: 1, value: 4 },
              { type: 'stat', label: '面积 · 平方米', value: '{{area}}' },
            ],
          },
        ],
      }) +
      '\n```',
  ],
  [
    '空间模型',
    '用简单的立体模型说明三视图。',
    '拖动这个 **L 形组合体**，分别从正面、上面和左侧观察。' +
      ui({
        type: 'scene3d',
        title: '组合体 · 拖动旋转',
        meshes: [
          { shape: 'box', size: [2.4, 0.72, 1.2], position: [0, -0.4, 0], color: '#508bd9' },
          { shape: 'box', size: [0.8, 0.94, 1.2], position: [-0.8, 0.43, 0], color: '#89caff' },
        ],
      }) +
      ui({
        type: 'tabs',
        tabs: ['主视图', '俯视图', '左视图'].map((label, i) => ({
          label,
          items: [
            {
              type: 'text',
              content: [
                '从正面看，轮廓像字母 L。',
                '从上面看，外轮廓是长方形，左侧多出一条棱线。',
                '从左侧看，外轮廓是长方形。',
              ][i],
            },
          ],
        })),
      }),
  ],
  [
    '数据与清单',
    '做一张本周学习报告示例。',
    '下面是示例数据，点击表头可以排序。' +
      ui(
        {
          type: 'card',
          title: '学习时间 · 本周',
          items: [
            {
              type: 'stat',
              label: '累计时长',
              value: '12 小时',
              delta: '+20%',
              spark: [1, 3, 2, 2, 1, 3, 4],
            },
            { type: 'progress', label: '每周目标', value: 75, valueLabel: '12 / 16 h' },
          ],
        },
        {
          type: 'table',
          columns: ['科目', '小时'],
          types: ['text', 'bar'],
          rows: [
            ['数学', '6'],
            ['物理', '4'],
            ['英语', '2'],
          ],
        },
      ) +
      '**下次复习**' +
      ui(
        { type: 'checkbox', label: '整理错题' },
        { type: 'checkbox', label: '重做物理实验题' },
        { type: 'checkbox', label: '复习词汇' },
      ),
  ],
  [
    '齿轮实验',
    '怎样让输出转速减半？',
    '让从动轮的齿数是主动轮的两倍。点击播放，试试改变齿数。' +
      ui({ type: 'gears', driver: 24, driven: 48, rpm: 12 }),
  ],
  [
    '配对游戏',
    '用一个小游戏帮我复习英文单词。',
    '找出四组对应的词。' +
      ui({
        type: 'match',
        pairs: [
          ['tide', '潮汐'],
          ['dawn', '黎明'],
          ['mist', '薄雾'],
          ['breeze', '微风'],
        ],
      }),
  ],
  [
    '动手选方向',
    '我想从零学习工程制图。',
    '你最想先解决哪个问题？选中后，用下面的按钮继续。' +
      ui({
        type: 'choices',
        title: '选择学习方向',
        mode: 'multi',
        items: [
          { label: '三视图', hint: '空间关系不容易想象' },
          { label: '剖面图', hint: '不确定剖切后会看到什么' },
          { label: '尺寸标注', hint: '读不懂公差和标记' },
        ],
        submit: '开始学习',
        action: '请结合我选的内容，设计一个循序渐进的交互练习。',
      }),
  ],
]
